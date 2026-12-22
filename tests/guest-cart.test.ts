import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import type { AppDb } from "../src/lib/db";
import {
  claimGuestCart,
  guestCartOwner,
  guestCartCookieOptions,
} from "../src/lib/guest-cart";

const guestA = "guest:12345678-1234-4123-8123-123456789abc";
const guestB = "guest:abcdefab-1234-4123-8123-123456789abc";
test("guest cookies support the HTTPS preview proxy while localhost works over HTTP", () => {
  for (const address of [
    "https://mac-sport-store.monstarx.app/",
    "http://3000-preview.e2b.app/",
  ]) {
    assert.deepEqual(guestCartCookieOptions(new URL(address)), {
      path: "/",
      httpOnly: true,
      sameSite: "none",
      secure: true,
      partitioned: true,
    });
  }
  for (const address of [
    "http://127.0.0.1:3000/",
    "http://localhost:3000/",
    "http://[::1]:3000/",
  ]) {
    assert.deepEqual(guestCartCookieOptions(new URL(address)), {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      partitioned: false,
    });
  }
});
function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  const migrations = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    sqlite.exec(readFileSync(new URL(name, migrations), "utf8"));
  }
  const db = drizzle(async (query, params) => {
    sqlite.prepare(query).run(...params);
    return { rows: [] };
  }) as unknown as AppDb;
  const insert = (owner: string, variant: string, quantity: number) =>
    sqlite
      .prepare(
        "INSERT INTO cart_items(id,user_id,variant_id,quantity) VALUES(?,?,?,?)",
      )
      .run(`${owner}:${variant}`, owner, variant, quantity);
  const rows = (owner: string) =>
    sqlite
      .prepare(
        "SELECT variant_id,quantity FROM cart_items WHERE user_id=? ORDER BY variant_id",
      )
      .all(owner)
      .map((row) => [row.variant_id, row.quantity]);
  return { sqlite, db, insert, rows };
}

test("guest cookie cannot select an account cart or an arbitrary owner", () => {
  assert.equal(guestCartOwner(undefined), null);
  for (const value of [
    "customer-1",
    "guest:12345678-1234-4123-8123-123456789abc",
    "../../customer-1",
    "12345678-1234-1123-8123-123456789abc",
  ]) {
    assert.equal(guestCartOwner(value), null);
  }
  assert.equal(guestCartOwner(guestA.slice(6).toUpperCase()), guestA);
});

test("sign-in atomically combines sizes and consumes only this guest cart", async (t) => {
  const { sqlite, db, insert, rows } = fixture();
  t.after(() => sqlite.close());
  insert(guestA, "p-tee-S", 2);
  insert(guestA, "p-shorts-M", 1);
  insert("customer-1", "p-tee-S", 1);
  insert("customer-1", "p-cap-OS", 1);
  insert(guestB, "p-pants-L", 4);
  insert("customer-2", "p-tee-S", 5);
  await claimGuestCart(db, guestA, "customer-1");
  assert.deepEqual(rows("customer-1"), [
    ["p-cap-OS", 1],
    ["p-shorts-M", 1],
    ["p-tee-S", 3],
  ]);
  assert.deepEqual(rows(guestA), []);
  assert.deepEqual(rows(guestB), [["p-pants-L", 4]]);
  assert.deepEqual(rows("customer-2"), [["p-tee-S", 5]]);
  // Lost responses, two loader requests, and a reload must not add the guest items again.
  await claimGuestCart(db, guestA, "customer-1");
  assert.deepEqual(rows("customer-1"), [
    ["p-cap-OS", 1],
    ["p-shorts-M", 1],
    ["p-tee-S", 3],
  ]);
});

test("combined quantities retain the per-size limit without losing other sizes", async (t) => {
  const { sqlite, db, insert, rows } = fixture();
  t.after(() => sqlite.close());
  insert("customer-1", "p-tee-S", 8);
  insert(guestA, "p-tee-S", 5);
  insert(guestA, "p-tee-M", 2);
  await claimGuestCart(db, guestA, "customer-1");
  assert.deepEqual(rows("customer-1"), [
    ["p-tee-M", 2],
    ["p-tee-S", 10],
  ]);
});

test("a failed transfer keeps both original carts intact for recovery", async (t) => {
  const { sqlite, db, insert, rows } = fixture();
  t.after(() => sqlite.close());
  insert(guestA, "p-tee-S", 2);
  insert(guestA, "p-shorts-M", 1);
  insert("customer-1", "p-tee-S", 1);
  sqlite.exec(
    "CREATE TRIGGER interrupt_transfer BEFORE UPDATE ON cart_items WHEN NEW.variant_id='p-shorts-M' AND NEW.user_id='customer-1' BEGIN SELECT RAISE(ABORT,'transfer interrupted'); END",
  );
  await assert.rejects(claimGuestCart(db, guestA, "customer-1"));
  assert.deepEqual(rows(guestA), [
    ["p-shorts-M", 1],
    ["p-tee-S", 2],
  ]);
  assert.deepEqual(rows("customer-1"), [["p-tee-S", 1]]);
  sqlite.exec("DROP TRIGGER interrupt_transfer");
  await claimGuestCart(db, guestA, "customer-1");
  assert.deepEqual(rows("customer-1"), [
    ["p-shorts-M", 1],
    ["p-tee-S", 3],
  ]);
});

test("an account cart cannot be passed off as a guest cart", async (t) => {
  const { sqlite, db, insert, rows } = fixture();
  t.after(() => sqlite.close());
  insert("customer-2", "p-tee-S", 1);
  await assert.rejects(claimGuestCart(db, "customer-2", "customer-1"));
  await assert.rejects(claimGuestCart(db, guestA, guestB));
  assert.deepEqual(rows("customer-2"), [["p-tee-S", 1]]);
});
