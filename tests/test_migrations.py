import json, sqlite3, unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
class CommerceMigrationTests(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:')
  self.db.execute('PRAGMA foreign_keys=ON')
  for p in sorted((ROOT/'migrations').glob('*.sql')):self.db.executescript(p.read_text())
 def tearDown(self):self.db.close()
 def item(self,quantity=1):return {'variantId':'p-tee-M','name':'AeroDry Training Tee','size':'M','image':'https://example.com/tee.webp','price':63900,'quantity':quantity}
 def order(self,oid='order-1',customer='customer-1',quantity=1,discount=0,code=''):
  subtotal=63900*quantity;shipping=0 if subtotal-discount>=99900 else 6900
  self.db.execute('INSERT INTO orders(id,user_id,customer_name,email,phone,address,city,state,postcode,total,shipping,status,items_json,created_at,is_sample,stock_state,payment_state,payment_provider,discount,coupon_code) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(oid,customer,'Test customer','test@example.test','9000000000','Test street address','Chennai','Tamil Nadu','600001',subtotal-discount+shipping,shipping,'pending',json.dumps([self.item(quantity)]),'2026-12-14T00:00:00.000Z',0,'reserved','unstarted','razorpay',discount,code))
 def scalar(self,sql):return self.db.execute(sql).fetchone()[0]
 def test_one_snapshot_and_reservation(self):
  self.order();self.assertEqual(self.scalar("SELECT count(*) FROM order_items WHERE order_id='order-1'"),1);self.assertEqual(self.scalar("SELECT stock FROM variants WHERE id='p-tee-M'"),14)
 def test_paid_cleans_exact_cart_and_fulfills_once(self):
  self.db.execute("INSERT INTO cart_items VALUES('customer-1:p-tee-M','customer-1','p-tee-M',1)");self.order()
  self.db.execute("UPDATE orders SET status='paid' WHERE id='order-1' AND status='pending'")
  self.db.execute("UPDATE orders SET status='paid' WHERE id='order-1' AND status='pending'")
  self.assertEqual(self.scalar("SELECT count(*) FROM cart_items"),0);self.assertEqual(self.scalar("SELECT count(*) FROM order_notifications WHERE order_id='order-1'"),1);self.assertEqual(self.scalar("SELECT stock_state FROM orders WHERE id='order-1'"),'sold')
 def test_paid_preserves_extra_cart_quantity(self):
  self.db.execute("INSERT INTO cart_items VALUES('customer-1:p-tee-M','customer-1','p-tee-M',3)");self.order();self.db.execute("UPDATE orders SET status='paid' WHERE id='order-1'");self.assertEqual(self.scalar('SELECT quantity FROM cart_items'),2)
 def test_paid_cleans_reduced_cart_without_constraint_failure(self):
  self.db.execute("INSERT INTO cart_items VALUES('customer-1:p-tee-M','customer-1','p-tee-M',1)");self.order(quantity=2);self.db.execute("UPDATE orders SET status='paid' WHERE id='order-1'");self.assertEqual(self.scalar('SELECT count(*) FROM cart_items'),0)
 def test_expiry_releases_once(self):
  self.order();self.db.execute("UPDATE orders SET status='expired' WHERE id='order-1'");self.db.execute("UPDATE orders SET status='expired' WHERE id='order-1'");self.assertEqual(self.scalar("SELECT stock FROM variants WHERE id='p-tee-M'"),15)
 def test_overselling_rejected_atomically(self):
  self.db.execute("UPDATE variants SET stock=1 WHERE id='p-tee-M'");self.order()
  with self.assertRaises(sqlite3.IntegrityError):self.order('order-2','customer-2')
  self.assertEqual(self.scalar("SELECT stock FROM variants WHERE id='p-tee-M'"),0);self.assertEqual(self.scalar("SELECT count(*) FROM orders WHERE is_sample=0"),1)
 def test_one_pending_checkout_per_customer(self):
  self.order()
  with self.assertRaises(sqlite3.IntegrityError):self.order('order-2')
 def test_coupon_limit_and_release(self):
  self.db.execute("INSERT INTO coupons(code,kind,value,max_uses) VALUES('MOVE10','percent',10,1)");self.order(discount=6390,code='MOVE10')
  with self.assertRaises(sqlite3.IntegrityError):self.order('order-2','customer-2',discount=6390,code='MOVE10')
  self.db.execute("UPDATE orders SET status='expired' WHERE id='order-1'");self.order('order-2','customer-2',discount=6390,code='MOVE10')
  self.assertEqual(self.scalar("SELECT used FROM coupons WHERE code='MOVE10'"),1)
 def test_tampered_price_and_discount_rejected(self):
  with self.assertRaises(sqlite3.IntegrityError):self.order(discount=100)
  self.assertEqual(self.scalar("SELECT stock FROM variants WHERE id='p-tee-M'"),15)
 def test_stale_staff_stock_update_rejected(self):
  self.order()
  with self.assertRaises(sqlite3.IntegrityError):self.db.execute("INSERT INTO stock_changes VALUES('adjustment','p-tee-M','staff',15,20,'2026-12-14')")
  self.db.execute("INSERT INTO stock_changes VALUES('adjustment','p-tee-M','staff',14,20,'2026-12-14')");self.assertEqual(self.scalar("SELECT stock FROM variants WHERE id='p-tee-M'"),20)
 def test_completed_refund_cannot_regress_from_a_late_api_response(self):
  self.order();self.db.execute("UPDATE orders SET status='paid' WHERE id='order-1'")
  self.db.execute("UPDATE orders SET refund_state='creating' WHERE id='order-1' AND refund_state='none'")
  self.db.execute("UPDATE orders SET status='refunded',refund_state='processed',refund_id='rfnd_verified' WHERE id='order-1'")
  self.db.execute("UPDATE orders SET status='refund_pending',refund_state='pending' WHERE id='order-1' AND refund_state='creating'")
  self.db.execute("UPDATE orders SET refund_state='unknown' WHERE id='order-1' AND refund_state='creating'")
  self.assertEqual(self.scalar("SELECT refund_state FROM orders WHERE id='order-1'"),'processed');self.assertEqual(self.scalar("SELECT status FROM orders WHERE id='order-1'"),'refunded')
 def test_size_and_colour_are_independent_and_order_dimensions_are_snapshotted(self):
  self.db.execute("UPDATE products SET brand='QA Brand' WHERE id='p-tee'")
  self.db.execute("INSERT INTO variants(id,product_id,legacy_key,size,color,sku,stock) VALUES('qa-red','p-tee','qa-red','M','Red','QA-RED',3)")
  with self.assertRaises(sqlite3.IntegrityError):
   self.db.execute("INSERT INTO variants(id,product_id,legacy_key,size,color,sku,stock) VALUES('qa-duplicate','p-tee','qa-duplicate','M','red','QA-OTHER',4)")
  self.order()
  self.db.execute("UPDATE products SET brand='Updated' WHERE id='p-tee'")
  self.db.execute("UPDATE variants SET sku='UPDATED-SKU' WHERE id='p-tee-M'")
  self.assertEqual(self.db.execute("SELECT brand,sku FROM order_items WHERE order_id='order-1'").fetchone(),('QA Brand','p-tee-M'))
  self.assertEqual(self.scalar("SELECT stock FROM variants WHERE id='qa-red'"),3)
 def guest_cod(self, oid='guest-order', postcode='600001'):
  self.db.execute("INSERT INTO orders(id,customer_name,email,phone,address,city,state,postcode,total,shipping,status,items_json,created_at,is_sample,stock_state,payment_state,payment_provider,payment_method,guest_key_hash,guest_cart_owner) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (oid,'Local QA','test@example.test','9000000000','Test street address','Chennai','Tamil Nadu',postcode,70800,6900,'pending',json.dumps([self.item()]),'2026-12-18T00:00:00.000Z',0,'reserved','unstarted','cod','cod','a'*64,'guest:qa'))
 def enable_cod(self):
  self.db.execute("UPDATE store_settings SET value=json_set(value,'$.codEnabled',json('true'),'$.policiesApproved',json('true'),'$.codPostcodes',json('[\"600001\"]'),'$.codMaxTotal',100000) WHERE key='store'")
  self.db.execute("INSERT INTO cart_items VALUES('guest:qa:p-tee-M','guest:qa','p-tee-M',1)")
 def test_cod_requires_approved_postcode_and_cash_collection(self):
  self.enable_cod()
  with self.assertRaises(sqlite3.IntegrityError): self.guest_cod(postcode='600002')
  self.guest_cod()
  self.assertEqual(self.db.execute("SELECT status,stock_state,payment_state,paid_at FROM orders WHERE id='guest-order'").fetchone(),('processing','sold','awaiting_collection',None))
  self.assertEqual(self.scalar("SELECT COUNT(*) FROM cart_items WHERE user_id='guest:qa'"),0)
  self.assertEqual(self.scalar("SELECT COUNT(*) FROM order_notifications WHERE order_id='guest-order' AND event='confirmed'"),1)
  with self.assertRaises(sqlite3.IntegrityError): self.guest_cod('different-draft')
  self.db.execute("UPDATE orders SET status='shipped' WHERE id='guest-order'")
  with self.assertRaises(sqlite3.IntegrityError): self.db.execute("UPDATE orders SET status='delivered' WHERE id='guest-order'")
  self.db.execute("UPDATE orders SET status='delivered',payment_state='paid',paid_at='2026-12-18T10:00:00.000Z' WHERE id='guest-order'")
  self.assertEqual(self.scalar("SELECT status FROM orders WHERE id='guest-order'"),'delivered')
 def test_unshipped_cod_cancellation_releases_stock_once(self):
  self.enable_cod();self.guest_cod()
  self.db.execute("UPDATE orders SET status='cancelled' WHERE id='guest-order'")
  self.db.execute("UPDATE orders SET status='cancelled' WHERE id='guest-order'")
  self.assertEqual(self.scalar("SELECT stock FROM variants WHERE id='p-tee-M'"),15)
  self.assertEqual(self.scalar("SELECT stock_state FROM orders WHERE id='guest-order'"),'released')
 def test_guest_online_capture_consumes_only_its_own_cart(self):
  self.db.execute("INSERT INTO cart_items VALUES('qa-own','guest:qa','p-tee-M',2)")
  self.db.execute("INSERT INTO cart_items VALUES('qa-other','guest:other','p-tee-M',1)")
  self.db.execute("INSERT INTO orders(id,customer_name,email,phone,address,city,state,postcode,total,shipping,status,items_json,created_at,is_sample,stock_state,payment_state,payment_provider,guest_key_hash,guest_cart_owner) VALUES('guest-online','Guest QA','test@example.test','9000000000','Test street','Chennai','Tamil Nadu','600001',127800,0,'pending',?,'2026-12-18',0,'reserved','unstarted','razorpay',?,'guest:qa')",(json.dumps([self.item(2)]),'a'*64))
  self.db.execute("UPDATE orders SET status='paid' WHERE id='guest-online' AND status='pending'")
  self.assertEqual(self.db.execute("SELECT user_id,quantity FROM cart_items").fetchall(),[('guest:other',1)])
  self.assertEqual(self.scalar("SELECT stock_state FROM orders WHERE id='guest-online'"),'sold')
 def test_catalogue_import_failure_rolls_back_all_products(self):
  product={'id':'qa-import','slug':'qa-import','name':'Example tee','brand':'Example','category':'T-Shirts','audience':'Unisex','description':'Example catalogue item','price':10000,'comparePrice':0,'image':'https://example.test/tee.png','color':'Grey','variants':[{'id':'qa-v','size':'M','color':'Grey','sku':'p-tee-M','stock':5}]}
  with self.assertRaises(sqlite3.IntegrityError): self.db.execute('INSERT INTO catalog_csv_import(payload) VALUES(?)',(json.dumps([product]),))
  self.assertEqual(self.scalar("SELECT count(*) FROM products WHERE id='qa-import'"),0)
 def test_upgrade_repairs_duplicates_without_losing_legacy(self):
  db=sqlite3.connect(':memory:')
  for p in sorted((ROOT/'migrations').glob('000[012]*.sql')):db.executescript(p.read_text())
  db.execute("INSERT INTO orders(id,user_id,customer_name,email,phone,address,city,state,postcode,total,shipping,status,items_json,created_at,is_sample,stock_state) VALUES('old','customer','Test','test@example.test','9000000000','Test street','Chennai','Tamil Nadu','600001',70800,6900,'pending',?,'2026-12-14',0,'reserved')",(json.dumps([self.item()]),))
  self.assertEqual(db.execute("SELECT count(*) FROM order_items WHERE order_id='old'").fetchone()[0],2)
  db.executescript((ROOT/'migrations/0005_commerce_and_razorpay.sql').read_text())
  self.assertEqual(db.execute("SELECT count(*) FROM order_items WHERE order_id='old'").fetchone()[0],1)
  self.assertEqual(db.execute("SELECT count(*) FROM order_items WHERE order_id='sample-001'").fetchone()[0],1)
  for migration in sorted((ROOT/'migrations').glob('000[6-9]*.sql')):
   db.executescript(migration.read_text())
  self.assertEqual(db.execute("SELECT variant_id,size,brand,color FROM order_items WHERE order_id='old'").fetchone(),('p-tee-M','M',None,None))
  self.assertEqual(db.execute("SELECT size,sku FROM variants WHERE id='p-tee-M'").fetchone(),('M','p-tee-M'))
  self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(),[])
  db.close()
if __name__=='__main__':unittest.main()
