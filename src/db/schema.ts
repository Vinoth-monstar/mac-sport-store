export * from "./auth-schema";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  brand: text("brand").notNull().default(""),
  audience: text("audience").notNull(),
  description: text("description").notNull(),
  price: integer("price").notNull(),
  comparePrice: integer("compare_price").notNull(),
  image: text("image").notNull(),
  color: text("color").notNull(),
  badge: text("badge").notNull().default(""),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  imagesJson: text("images_json").notNull().default("[]"),
  fabric: text("fabric").notNull().default(""),
  fit: text("fit").notNull().default(""),
  care: text("care").notNull().default(""),
  sizeGuide: text("size_guide").notNull().default(""),
  createdAt: text("created_at").notNull().default(""),
});
export const variants = sqliteTable("variants", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull(),
  legacyKey: text("legacy_key").notNull(),
  size: text("size").notNull().default(""),
  color: text("color").notNull().default(""),
  sku: text("sku").notNull().default(""),
  stock: integer("stock").notNull(),
});
export const cartItems = sqliteTable("cart_items", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  variantId: text("variant_id").notNull(),
  quantity: integer("quantity").notNull(),
});
export const profiles = sqliteTable("profiles", {
  userId: text("user_id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  city: text("city").notNull().default(""),
  state: text("state").notNull().default(""),
  postcode: text("postcode").notNull().default(""),
});
export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  guestKeyHash: text("guest_key_hash"),
  guestCartOwner: text("guest_cart_owner"),
  customerName: text("customer_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  postcode: text("postcode").notNull(),
  total: integer("total").notNull(),
  shipping: integer("shipping").notNull(),
  status: text("status").notNull().default("draft"),
  itemsJson: text("items_json").notNull(),
  createdAt: text("created_at").notNull(),
  isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
  attemptKey: text("attempt_key"),
  attemptParams: text("attempt_params"),
  attemptAt: text("attempt_at"),
  stripeSession: text("stripe_session"),
  notificationState: text("notification_state").notNull().default("none"),
  paymentState: text("payment_state").notNull().default("unstarted"),
  stockState: text("stock_state").notNull().default("none"),
  paidAt: text("paid_at"),
  paymentProvider: text("payment_provider").notNull().default("stripe"),
  paymentMethod: text("payment_method").notNull().default(""),
  refundedAt: text("refunded_at"),
  refundedAmount: integer("refunded_amount"),
  razorpayOrderId: text("razorpay_order_id"),
  razorpayPaymentId: text("razorpay_payment_id"),
  couponCode: text("coupon_code").notNull().default(""),
  discount: integer("discount").notNull().default(0),
  courier: text("courier").notNull().default(""),
  trackingNumber: text("tracking_number").notNull().default(""),
  trackingUrl: text("tracking_url").notNull().default(""),
  requestType: text("request_type").notNull().default(""),
  requestReason: text("request_reason").notNull().default(""),
  staffNote: text("staff_note").notNull().default(""),
  refundId: text("refund_id"),
  refundState: text("refund_state").notNull().default("none"),
});
export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  variantId: text("variant_id").notNull(),
  productName: text("product_name").notNull(),
  productId: text("product_id"),
  brand: text("brand"),
  category: text("category"),
  color: text("color"),
  sku: text("sku"),
  size: text("size").notNull(),
  image: text("image").notNull(),
  price: integer("price").notNull(),
  quantity: integer("quantity").notNull(),
});
export const orderNotifications = sqliteTable("order_notifications", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  event: text("event").notNull(),
  state: text("state").notNull().default("queued"),
  createdAt: text("created_at").notNull(),
});
export const storeSettings = sqliteTable("store_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
export const coupons = sqliteTable("coupons", {
  code: text("code").primaryKey(),
  kind: text("kind").notNull(),
  value: integer("value").notNull(),
  minimum: integer("minimum").notNull().default(0),
  maxUses: integer("max_uses").notNull().default(0),
  used: integer("used").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  endsAt: text("ends_at").notNull().default(""),
});
export const wishlist = sqliteTable("wishlist", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  productId: text("product_id").notNull(),
});
export const orderEvents = sqliteTable("order_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: text("order_id").notNull(),
  status: text("status").notNull(),
  message: text("message").notNull().default(""),
  createdAt: text("created_at").notNull(),
});
export const paymentEvents = sqliteTable("payment_events", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  orderId: text("order_id").notNull(),
  createdAt: text("created_at").notNull(),
});
export const supportTickets = sqliteTable("support_tickets", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  state: text("state").notNull().default("open"),
  createdAt: text("created_at").notNull(),
});
export const stockChanges = sqliteTable("stock_changes", {
  id: text("id").primaryKey(),
  variantId: text("variant_id").notNull(),
  actorId: text("actor_id").notNull(),
  previous: integer("previous").notNull(),
  current: integer("current").notNull(),
  createdAt: text("created_at").notNull(),
});
export type Product = typeof products.$inferSelect;
export type Variant = typeof variants.$inferSelect;
export type StoreOrder = typeof orders.$inferSelect;
export const productReviews = sqliteTable("product_reviews", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull(),
  userId: text("user_id").notNull(),
  displayName: text("display_name").notNull(),
  rating: integer("rating").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  state: text("state").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
});
