import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/stripe/webhook')({ server: { handlers: { POST: async ({ request }) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret || !process.env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe is not connected yet. Configure STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in Backend → Secrets.' }, { status: 503 })
  const raw = await request.text()
  if (raw.length > 1024 * 1024) return new Response('Payload too large', { status: 413 })
  const parts = (request.headers.get('stripe-signature') ?? '').split(',').map(part => part.trim().split('='))
  const timestamp = parts.find(([key]) => key === 't')?.[1] ?? ''
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value)
  if (!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return new Response('Invalid signature', { status: 400 })
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`)))
  const valid = signatures.some(signature => {
    if (!signature || !/^[a-f0-9]{64}$/.test(signature)) return false
    let difference = 0
    for (let i = 0; i < digest.length; i++) difference |= digest[i]! ^ Number.parseInt(signature.slice(i * 2, i * 2 + 2), 16)
    return difference === 0
  })
  if (!valid) return new Response('Invalid signature', { status: 400 })
  let event: { type?: string; data?: { object?: { id?: string; client_reference_id?: string; metadata?: { order_id?: string } } } }
  try { event = JSON.parse(raw) as typeof event } catch { return new Response('Invalid event', { status: 400 }) }
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'checkout.session.expired'].includes(event.type ?? '')) return Response.json({ received: true })
  const session = event.data?.object
  const orderId = session?.client_reference_id
  if (!session?.id || !/^cs_[a-zA-Z0-9_]+$/.test(session.id) || !orderId || session.metadata?.order_id !== orderId) return new Response('Invalid order reference', { status: 400 })
  try {
    const { getDb } = await import('@/lib/db')
    const { orders } = await import('@/db/schema')
    const { and, eq, isNull } = await import('drizzle-orm')
    const { retrieveCheckoutSession } = await import('@/lib/monstarx/stripe.server')
    const { applyProviderState, deliverNotification, expectedOrder } = await import('@/lib/order-flow.server')
    const db = await getDb()
    const order = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.isSample, false))).get()
    if (!order || !order.attemptAt || (order.stripeSession && order.stripeSession !== session.id)) return new Response('Order not recognized', { status: 400 })
    const state = await retrieveCheckoutSession(session.id, { expected: expectedOrder(order), timeoutMs: 10000 })
    if (!order.stripeSession) await db.update(orders).set({ stripeSession: session.id }).where(and(eq(orders.id, order.id), isNull(orders.stripeSession)))
    await applyProviderState(order, state)
    await deliverNotification(order.id)
    return Response.json({ received: true })
  } catch {
    console.error('Stripe webhook could not reconcile the saved order.')
    return Response.json({ error: 'Order reconciliation is temporarily unavailable.' }, { status: 503 })
  }
} } } })
