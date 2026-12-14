import { createServerFn } from '@tanstack/react-start'
import { and, eq, sql } from 'drizzle-orm'
import { getRequest } from '@tanstack/react-start/server'
import { getDb } from '@/lib/db'
import { requireUser } from '@/lib/session.server'
import { cartItems, orders, products, profiles, variants } from '@/db/schema'
import { checkoutInput, shippingFor } from '@/lib/store-input'
import type { Delivery } from '@/lib/store-input'
import { validateInput } from '@/lib/monstarx/validation'
import type { CheckoutActionResult, CheckoutRecovery } from '@/lib/monstarx/checkout'

export const getCheckout = createServerFn({ method: 'GET' }).handler(async () => {
  const viewer = await requireUser(); const db = await getDb()
  const [items, profile, pending] = await Promise.all([
    db.select({ variantId: variants.id, name: products.name, size: variants.size, image: products.image, price: products.price, stock: variants.stock, active: products.active, quantity: cartItems.quantity }).from(cartItems).innerJoin(variants, eq(cartItems.variantId, variants.id)).innerJoin(products, eq(variants.productId, products.id)).where(eq(cartItems.userId, viewer.id)),
    db.select().from(profiles).where(eq(profiles.userId, viewer.id)).get(),
    db.select({ id: orders.id }).from(orders).where(and(eq(orders.userId, viewer.id), eq(orders.status, 'pending'), eq(orders.isSample, false))).get(),
  ])
  return { viewer, items, profile: profile ?? { name: viewer.name, phone: '', address: '', city: '', state: '', postcode: '' }, pendingId: pending?.id ?? null, draftId: crypto.randomUUID(), connected: !!process.env.STRIPE_SECRET_KEY }
})
export const prepareOrder = createServerFn({ method: 'POST' }).validator((input: Delivery & { orderId: string; agreed: boolean }) => input).handler(async ({ data }) => {
  const c = validateInput(checkoutInput, data); if (!c.ok) return { error: c.error }
  const viewer = await requireUser(); const db = await getDb()
  const existing = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.userId, viewer.id), eq(orders.status, 'pending'), eq(orders.isSample, false))).get()
  if (existing) return { orderId: existing.id }
  const same = await db.select({ id: orders.id, userId: orders.userId }).from(orders).where(eq(orders.id, c.data.orderId)).get()
  if (same) return same.userId === viewer.id ? { orderId: same.id } : { error: 'Please open checkout again to start your order.' }
  if (!process.env.STRIPE_SECRET_KEY) return { error: 'Stripe is not connected yet. Payments are unavailable. Your shopping bag has been saved.' }
  const items = await db.select({ variantId: variants.id, name: products.name, size: variants.size, image: products.image, price: products.price, stock: variants.stock, active: products.active, quantity: cartItems.quantity }).from(cartItems).innerJoin(variants, eq(cartItems.variantId, variants.id)).innerJoin(products, eq(variants.productId, products.id)).where(eq(cartItems.userId, viewer.id))
  if (!items.length) return { error: 'Your bag is empty. Add your gear before checking out.' }
  if (items.some(i => !i.active || i.stock < i.quantity || i.quantity < 1 || i.quantity > 10)) return { error: 'Some sizes are no longer available in that quantity. Update your shopping bag before continuing.' }
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0); const shipping = shippingFor(subtotal); const id = c.data.orderId
  const origin = new URL(getRequest().url).origin
  const params: Record<string, string> = { mode: 'payment', ui_mode: 'hosted', client_reference_id: id, customer_email: viewer.email, success_url: `${origin}/orders/${id}`, cancel_url: `${origin}/orders/${id}`, 'metadata[order_id]': id, 'payment_method_types[0]': 'card' }
  items.forEach((i, n) => { params[`line_items[${n}][price_data][currency]`] = 'inr'; params[`line_items[${n}][price_data][unit_amount]`] = String(i.price); params[`line_items[${n}][price_data][product_data][name]`] = `${i.name} / ${i.size}`; params[`line_items[${n}][quantity]`] = String(i.quantity) })
  if (shipping) { const n = items.length; params[`line_items[${n}][price_data][currency]`] = 'inr'; params[`line_items[${n}][price_data][unit_amount]`] = String(shipping); params[`line_items[${n}][price_data][product_data][name]`] = 'Standard delivery'; params[`line_items[${n}][quantity]`] = '1' }
  try {
    await db.insert(orders).values({ id, userId: viewer.id, customerName: c.data.name, email: viewer.email, phone: c.data.phone, address: c.data.address, city: c.data.city, state: c.data.state, postcode: c.data.postcode, total: subtotal + shipping, shipping, status: 'pending', stockState: 'reserved', paymentState: 'unstarted', itemsJson: JSON.stringify(items.map(({ stock: _stock, active: _active, ...item }) => item)), createdAt: new Date().toISOString(), attemptKey: `mac-order-${id}`, attemptParams: JSON.stringify(params), isSample: false })
    return { orderId: id }
  } catch {
    // Concurrent duplicate submissions return the already-persisted order, never a second reservation.
    const saved = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.userId, viewer.id), eq(orders.status, 'pending'))).get()
    if (saved) return { orderId: saved.id }
    return { error: 'Stock or prices changed while saving. Check your bag and try again. No payment was started.' }
  }
})
export const inspectPreparedOrder = createServerFn({ method: 'GET' }).handler(async () => {
  const viewer = await requireUser(); const db = await getDb()
  return await db.select({ id: orders.id }).from(orders).where(and(eq(orders.userId, viewer.id), eq(orders.status, 'pending'))).get() ?? null
})
export const startPayment = createServerFn({ method: 'POST' }).validator((input: { orderId: string; agreed: boolean }) => input).handler(async ({ data }): Promise<CheckoutActionResult> => {
  const viewer = await requireUser()
  const { ownedOrder, expectedOrder, readPayment, applyProviderState } = await import('@/lib/order-flow.server')
  const order = await ownedOrder(viewer.id, data.orderId)
  if (data.agreed !== true || order.status !== 'pending' || !order.attemptKey || !order.attemptParams) return { state: 'rejected', code: 'invalid_request' }
  if (!process.env.STRIPE_SECRET_KEY) return { state: 'rejected', code: 'configuration' }
  if (order.stripeSession) {
    const current = await readPayment(order)
    if (current.state === 'open') return { url: current.url }
    throw new Error('Check your saved payment status before continuing.')
  }
  if (order.attemptAt && Date.now() - new Date(order.attemptAt).getTime() >= 23 * 3600000) throw new Error('This saved request needs payment-provider review. Contact the store; do not create another payment.')
  const db = await getDb()
  const claimed = await db.update(orders).set({ paymentState: 'creating', attemptAt: sql`coalesce(${orders.attemptAt}, ${new Date().toISOString()})` }).where(and(eq(orders.id, order.id), eq(orders.status, 'pending'))).returning({ id: orders.id })
  if (!claimed.length) return { state: 'rejected', code: 'invalid_request' }
  const { createCheckoutSession, StripeRequestError } = await import('@/lib/monstarx/stripe.server')
  try {
    const state = await createCheckoutSession(JSON.parse(order.attemptParams) as Record<string, string>, { idempotencyKey: order.attemptKey, expected: expectedOrder(order), timeoutMs: 15000 })
    await db.update(orders).set({ stripeSession: state.id }).where(eq(orders.id, order.id))
    const current = await applyProviderState(order, state)
    if (current.state === 'open') return { url: current.url }
    throw new Error('Payment status has changed. Check this order before continuing.')
  } catch (error) {
    if (error instanceof StripeRequestError && ['not_sent', 'rejected'].includes(error.outcome)) {
      await db.update(orders).set({ paymentState: 'rejected' }).where(and(eq(orders.id, order.id), eq(orders.status, 'pending')))
      return { state: 'rejected', code: error.code === 'configuration' ? 'configuration' : 'provider' }
    }
    await db.update(orders).set({ paymentState: 'unknown' }).where(and(eq(orders.id, order.id), eq(orders.status, 'pending')))
    throw new Error('Payment could not be confirmed. Check this saved order before continuing.')
  }
})
export const checkPayment = createServerFn({ method: 'GET' }).validator((input: { orderId: string; agreed: boolean }) => input).handler(async ({ data }): Promise<CheckoutRecovery> => {
  const viewer = await requireUser(); const { ownedOrder, readPayment } = await import('@/lib/order-flow.server')
  return readPayment(await ownedOrder(viewer.id, data.orderId))
})
export const getOrder = createServerFn({ method: 'GET' }).validator((input: { orderId: string }) => input).handler(async ({ data }) => {
  const viewer = await requireUser(); const { orderSnapshot } = await import('@/lib/order-flow.server')
  return orderSnapshot(viewer.id, data.orderId)
})
export const sendOrderEmail = createServerFn({ method: 'POST' }).validator((input: { orderId: string }) => input).handler(async ({ data }) => {
  const viewer = await requireUser(); const { ownedOrder, deliverNotification } = await import('@/lib/order-flow.server')
  await ownedOrder(viewer.id, data.orderId)
  return deliverNotification(data.orderId)
})
export const cancelUnstartedOrder = createServerFn({ method: 'POST' }).validator((input: { orderId: string }) => input).handler(async ({ data }) => {
  const viewer = await requireUser(); const { ownedOrder } = await import('@/lib/order-flow.server'); const order = await ownedOrder(viewer.id, data.orderId)
  if (order.attemptAt || order.stripeSession || order.status !== 'pending') return { error: 'Payment may already have started. Check the saved order before making any changes.' }
  const db = await getDb()
  const { isNull } = await import('drizzle-orm')
  const changed = await db.update(orders).set({ status: 'expired', paymentState: 'cancelled_before_payment' }).where(and(eq(orders.id, order.id), eq(orders.status, 'pending'), isNull(orders.attemptAt), isNull(orders.stripeSession))).returning({ id: orders.id })
  return changed.length ? { success: true } : { error: 'Payment may have started. Check this order before trying again.' }
})
