export * from './auth-schema'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
export const products = sqliteTable('products', {
 id: text('id').primaryKey(), slug: text('slug').notNull().unique(), name: text('name').notNull(), category: text('category').notNull(), audience: text('audience').notNull(), description: text('description').notNull(), price: integer('price').notNull(), comparePrice: integer('compare_price').notNull(), image: text('image').notNull(), color: text('color').notNull(), badge: text('badge').notNull().default(''), active: integer('active',{mode:'boolean'}).notNull().default(true),
})
export const variants = sqliteTable('variants', {id:text('id').primaryKey(), productId:text('product_id').notNull(), size:text('size').notNull(), stock:integer('stock').notNull()})
export const cartItems = sqliteTable('cart_items',{id:text('id').primaryKey(),userId:text('user_id').notNull(),variantId:text('variant_id').notNull(),quantity:integer('quantity').notNull()})
export const profiles = sqliteTable('profiles',{userId:text('user_id').primaryKey(),name:text('name').notNull(),phone:text('phone').notNull().default(''),address:text('address').notNull().default(''),city:text('city').notNull().default(''),state:text('state').notNull().default(''),postcode:text('postcode').notNull().default('')})
export const orders = sqliteTable('orders',{
 id:text('id').primaryKey(),userId:text('user_id'),customerName:text('customer_name').notNull(),email:text('email').notNull(),phone:text('phone').notNull(),address:text('address').notNull(),city:text('city').notNull(),state:text('state').notNull(),postcode:text('postcode').notNull(),total:integer('total').notNull(),shipping:integer('shipping').notNull(),status:text('status').notNull().default('draft'),itemsJson:text('items_json').notNull(),createdAt:text('created_at').notNull(),isSample:integer('is_sample',{mode:'boolean'}).notNull().default(false),attemptKey:text('attempt_key'),attemptParams:text('attempt_params'),attemptAt:text('attempt_at'),stripeSession:text('stripe_session'),notificationState:text('notification_state').notNull().default('none'),paymentState:text('payment_state').notNull().default('unstarted'),stockState:text('stock_state').notNull().default('none'),paidAt:text('paid_at'),
})
export const orderItems=sqliteTable('order_items',{id:text('id').primaryKey(),orderId:text('order_id').notNull(),variantId:text('variant_id').notNull(),productName:text('product_name').notNull(),size:text('size').notNull(),image:text('image').notNull(),price:integer('price').notNull(),quantity:integer('quantity').notNull()})
export const orderNotifications=sqliteTable('order_notifications',{id:text('id').primaryKey(),orderId:text('order_id').notNull(),event:text('event').notNull(),state:text('state').notNull().default('queued'),createdAt:text('created_at').notNull()})
export type Product=typeof products.$inferSelect
export type Variant=typeof variants.$inferSelect
export type StoreOrder=typeof orders.$inferSelect
