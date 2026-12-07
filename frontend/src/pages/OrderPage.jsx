import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { formatPrice, statusLabel } from '../lib/format'

export function OrderPage() {
  const { id } = useParams()
  const { token } = useAuth()
  const [order, setOrder] = useState(null)
  const [upiReference, setUpiReference] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function refresh() {
    const next = await api.getOrder(token, id)
    setOrder(next)
    return next
  }

  useEffect(() => {
    let active = true
    refresh().catch((err) => {
      if (active) setError(err.message)
    })
    const timer = setInterval(() => {
      if (active) refresh().catch(() => {})
    }, 4000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [token, id])

  async function run(action, success) {
    setError('')
    setMessage('')
    try {
      setOrder(await action())
      if (success) setMessage(success)
    } catch (err) {
      setError(err.message)
    }
  }

  if (!order && !error) return <p className="text-ink-soft">Opening your order…</p>
  if (!order) {
    return (
      <div className="panel max-w-lg space-y-3">
        <p className="text-danger">{error}</p>
        <Link to="/orders" className="btn-secondary">
          Back to orders
        </Link>
      </div>
    )
  }

  const waitingForPayment = order.status === 'PLACED' && order.paymentStatus !== 'VERIFIED'

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="panel space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">{order.reference}</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">{statusLabel(order.status)}</h1>
        </div>
        <ul className="divide-y divide-line">
          {order.items.map((item) => (
            <li key={item.menuItemId} className="flex justify-between gap-4 py-3">
              <span>
                {item.quantity} × {item.name}
              </span>
              <span>{formatPrice(item.unitPrice * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <p className="font-display text-3xl font-semibold">{formatPrice(order.total)}</p>
        {order.status === 'READY' && (
          <div className="rounded-2xl bg-ink px-5 py-4 text-paper">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-stone-400">Pickup code</p>
            <p className="mt-1 font-display text-5xl font-semibold tracking-widest">{order.pickupCode}</p>
            <p className="mt-2 text-sm text-stone-300">Show this code at the counter.</p>
          </div>
        )}
        <ol className="space-y-2 text-sm text-ink-soft">
          {order.history.map((entry) => (
            <li key={`${entry.status}-${entry.at}`}>
              <span className="font-semibold text-ink">{statusLabel(entry.status)}</span>
              {' · '}
              {new Date(entry.at).toLocaleString()}
            </li>
          ))}
        </ol>
      </section>

      <aside className="space-y-4">
        {error && (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-herb">{message}</p>}

        {waitingForPayment && (
          <div className="panel space-y-4">
            <h2 className="font-display text-2xl font-semibold">Pay {formatPrice(order.total)}</h2>
            <button
              type="button"
              className="btn-primary w-full"
              onClick={() => run(() => api.payWithTestCard(token, order.id), 'Test payment received. The kitchen can see this order.')}
            >
              Pay with test card
            </button>
            <form
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault()
                run(() => api.submitUpi(token, order.id, upiReference), 'Reference sent. The counter still has to confirm it.')
              }}
            >
              <div className="field">
                <label htmlFor="upi">UPI reference</label>
                <input
                  id="upi"
                  value={upiReference}
                  onChange={(event) => setUpiReference(event.target.value)}
                  placeholder="From your UPI app"
                />
              </div>
              <button type="submit" className="btn-secondary w-full">
                Submit UPI reference
              </button>
            </form>
            {order.paymentMethod === 'UPI' && order.upiReference && (
              <p className="text-sm text-ink-soft">Waiting for the counter to confirm {order.upiReference}.</p>
            )}
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={() => run(() => api.issueCashCode(token, order.id), 'Read this code to the cashier.')}
            >
              Pay with cash
            </button>
            {order.cashCode && (
              <p className="rounded-xl bg-amber-soft px-3 py-3 text-center">
                <span className="block text-xs font-bold uppercase tracking-[0.14em] text-brass">Cash code</span>
                <span className="font-display text-4xl font-semibold">{order.cashCode}</span>
              </p>
            )}
            <button
              type="button"
              className="btn-danger w-full"
              onClick={() => run(() => api.cancelOrder(token, order.id), 'Order cancelled.')}
            >
              Cancel unpaid order
            </button>
          </div>
        )}

        {order.status === 'COLLECTED' && (
          <div className="panel space-y-2">
            <h2 className="font-display text-2xl font-semibold">Receipt</h2>
            <p className="text-sm text-ink-soft">{order.reference}</p>
            <p className="text-sm text-ink-soft">Paid · {formatPrice(order.total)}</p>
          </div>
        )}
      </aside>
    </div>
  )
}
