import { useEffect, useState } from 'react'
import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { ArrowRight, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react'
import { getSessionUser } from '@/lib/session'
import { useAction } from '@/lib/actions'
import { useCheckout } from '@/lib/monstarx/checkout'
import { cancelUnstartedOrder, checkPayment, getOrder, sendOrderEmail, startPayment } from '@/server/checkout'
import { Alert, Breadcrumb, money } from '@/components/store'

export const Route = createFileRoute('/orders/$id')({
  beforeLoad: async () => { if (!await getSessionUser()) throw redirect({ to: '/login' }) },
  loader: ({ params }) => getOrder({ data: { orderId: params.id } }),
  errorComponent: () => <main className="container page"><h1 className="page-title">Order unavailable.</h1><p className="page-intro">This order may not belong to your account, or its status could not be loaded.</p><Link className="btn btn-blue" to="/account">Back to your account</Link></main>,
  component: OrderPage,
})
type Snapshot = Awaited<ReturnType<typeof getOrder>>
function OrderPage() {
  const initial = Route.useLoaderData()
  return <OrderDetails key={initial.order.id} initial={initial}/>
}
function OrderDetails({ initial }: { initial: Snapshot }) {
  const [snapshot, setSnapshot] = useState(initial)
  const [agreed, setAgreed] = useState(false)
  const [warning, setWarning] = useState<string | null>(null)
  const navigate = useNavigate()
  const orderId = initial.order.id
  const inspect = useAction(getOrder, { refresh: false, onSuccess: setSnapshot })
  const inspectOrder = () => inspect.run({ data: { orderId } })
  const payment = useCheckout(startPayment, { reconcile: checkPayment, onReconciled: inspectOrder })
  // Recovery replays the SAME saved parameters and key, never creates a replacement attempt.
  const recover = useCheckout(startPayment, { reconcile: checkPayment, onReconciled: inspectOrder })
  const cancel = useAction(cancelUnstartedOrder, { onSuccess: result => { if ('success' in result) void navigate({ to: '/checkout' }) } })
  const email = useAction(sendOrderEmail, { onSuccess: result => { setWarning(result.warning); inspectOrder() } })
  useEffect(() => { setSnapshot(initial) }, [initial])
  useEffect(() => {
    const focus = () => inspect.run({ data: { orderId } })
    const visible = () => { if (document.visibilityState === 'visible') focus() }
    window.addEventListener('focus', focus)
    document.addEventListener('visibilitychange', visible)
    return () => { window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', visible) }
  }, [orderId])
  const { order, items, notifications, connected, canRecover, unstarted } = snapshot
  const complete = !!order.paidAt || snapshot.payment.state === 'complete'
  const expired = snapshot.payment.state === 'expired' && snapshot.payment.canStartNewAttempt
  const processing = snapshot.payment.state === 'processing'
  const unknown = !unstarted && snapshot.payment.state === 'unknown'
  const canPay = !complete && !expired && !processing && (!unknown || canRecover)
  const link = recover.link ?? payment.link
  const checkoutError = payment.error ?? recover.error
  return <main className="container page"><Breadcrumb current="Your order"/><div className="flex flex-wrap items-start justify-between gap-4 mb-6"><div><div className="eyebrow">YOUR NEXT MOVE</div><h1 className="page-title">Order {order.id.slice(0, 8).toUpperCase()}</h1><p className="page-intro mb-0">Placed {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(order.createdAt))}</p></div><span className={`status-pill ${order.status}`}>{order.status === 'pending' ? 'Awaiting payment' : order.status.replaceAll('_', ' ')}</span></div><div className="two-col"><div><section className="panel mb-6"><h2>Your gear</h2>{items.map(item => <div className="order-item" key={item.id}><img src={item.image} alt={item.productName}/><div className="text-wrap">{item.productName}<small>Size {item.size} · Qty {item.quantity}</small></div><span>{money(item.price * item.quantity)}</span></div>)}</section><section className="panel"><h2>Delivery details</h2><p className="address-block"><strong>{order.customerName}</strong><br/>{order.address}<br/>{order.city}, {order.state} {order.postcode}<br/>India<br/>{order.phone}<br/>{order.email}</p><p className="tax-note mt-4">Delivery details are fixed for this order. Contact info@macsport.in if you need help.</p></section><div className="account-nav mt-6"><Link to="/account">All orders</Link><Link to="/shop">Continue shopping</Link><Link to="/help">Shipping & returns</Link></div></div><aside><section className="panel"><h2>Order summary</h2><div className="summary-line"><span>Subtotal</span><span>{money(order.total - order.shipping)}</span></div><div className="summary-line"><span>Delivery</span><span>{order.shipping ? money(order.shipping) : 'FREE'}</span></div><div className="summary-line total"><span>Total paid{complete ? '' : ' when confirmed'}</span><span>{money(order.total)}</span></div><p className="tax-note">Inclusive of applicable taxes. No payment is confirmed by a return link alone.</p>{complete ? <div className="success-box"><CheckCircle2 size={22}/><span>Payment verified. Your order is {order.status === 'paid' ? 'confirmed' : order.status}.</span></div> : expired ? <div className="notice-box"><p>{order.paymentState === 'cancelled_before_payment' ? 'Cancelled before payment started.' : 'Stripe confirmed this checkout has expired.'} Your reserved stock has been released.</p><Link to="/checkout" className="prose-link">Return to checkout for a new order</Link></div> : <><div className="notice-box">{unstarted ? 'Your order is saved and these sizes are reserved. Payment has not started yet.' : processing ? 'Stripe is still processing this payment. Do not start another order.' : unknown ? 'The payment outcome is not confirmed. Check this saved order before making another payment.' : 'Your checkout is saved. Resume the same payment securely with Stripe.'}</div>{!connected && <p role="status" className="notice-box">Stripe is not connected yet. Payments will be available once the store connects Stripe. Your order is saved.</p>}{canPay && connected && <><label className="checkbox-label"><input type="checkbox" checked={agreed} disabled={!payment.ready} onChange={e => setAgreed(e.target.checked)}/><span>I agree to the <Link className="prose-link" to="/help">purchase, shipping and returns terms</Link>.</span></label>{!agreed && <p className="tax-note">Accept the purchase terms to enable secure payment.</p>}<button className="btn btn-blue wide-button" disabled={!payment.canStart || !agreed} onClick={() => payment.run({ data: { orderId, agreed: true } })}>{payment.pending ? 'Preparing secure payment…' : canRecover && !unstarted ? 'Recover saved payment request' : unstarted ? 'Pay securely with Stripe' : 'Check & resume payment'} <ArrowRight size={16}/></button></>}{link && <a {...link} className="btn btn-navy wide-button">Continue to Stripe <ArrowRight size={16}/></a>}{(payment.status === 'unknown' || payment.status === 'processing') && <button className="btn btn-outline wide-button" onClick={() => payment.check()}>{payment.pending ? 'Checking…' : 'Check the existing payment'}</button>}{canRecover && payment.status === 'unknown' && <div className="notice-box"><p>Recovering uses your original saved request, not a new payment. If this remains uncertain, contact the store with your order number.</p><button className="btn btn-outline wide-button" disabled={!recover.canStart || !agreed} onClick={() => recover.run({ data: { orderId, agreed: true } })}>{recover.pending ? 'Recovering original request…' : 'Recover original request once'}</button></div>}{checkoutError && <p className="error-box" role="alert">{checkoutError === 'configuration' ? 'Stripe is not connected yet. Your order is saved.' : 'We could not confirm the payment. Check this saved order before continuing. Do not start a different payment.'}</p>}{unstarted && <button className="prose-link text-xs mt-5" disabled={!cancel.ready || cancel.uncertain} onClick={() => cancel.run({ data: { orderId } })}>{cancel.pending ? 'Cancelling…' : 'Cancel before payment & edit bag'}</button>}<Alert error={cancel.error}/></>}<button className="btn btn-outline wide-button" disabled={!inspect.ready} onClick={inspectOrder}><RefreshCw size={14}/>{inspect.pending ? 'Checking saved order…' : 'Refresh order status'}</button><Alert error={inspect.error}/>{(payment.status === 'complete' || recover.status === 'complete') && !complete && <p className="notice-box">Payment has been checked. Refresh your saved order for its latest status.</p>}<div className="summary-line"><ShieldCheck size={15}/><span>Hosted securely by Stripe</span></div></section>{complete && <section className="panel mt-6"><h2>Order notifications</h2>{notifications.map(n => <p key={n.event} className="address-block">{n.event === 'paid' ? 'Order confirmation' : n.event}: {n.state === 'sent' ? 'Email sent' : n.state === 'queued' ? 'Ready to send' : n.state === 'skipped' ? 'Address cannot receive email' : 'Delivery not confirmed — check your inbox'}</p>)}{notifications.some(n => n.state === 'queued') && <button className="btn btn-outline wide-button" disabled={!email.ready || email.uncertain} onClick={() => email.run({ data: { orderId } })}>{email.pending ? 'Sending confirmation…' : 'Send pending order email'}</button>}<Alert error={email.error}/>{warning && <p className="notice-box" role="status">{warning}</p>}</section>}</aside></div></main>
}
