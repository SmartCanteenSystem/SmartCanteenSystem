import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { formatPrice, statusLabel } from '../lib/format'

export function KitchenPage() {
  const { token } = useAuth()
  const [board, setBoard] = useState(null)
  const [cash, setCash] = useState({ reference: '', code: '' })
  const [pickupCodes, setPickupCodes] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function refresh() {
    setBoard(await api.listKitchen(token))
  }

  useEffect(() => {
    refresh().catch((err) => setError(err.message))
    const timer = setInterval(() => refresh().catch(() => {}), 4000)
    return () => clearInterval(timer)
  }, [token])

  async function run(action, success) {
    setError('')
    setMessage('')
    try {
      await action()
      await refresh()
      setMessage(success)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Counter"
        title="Kitchen"
        summary="Only paid orders appear in the queue. Confirm UPI and cash before a dish is started."
      />
      {error && (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-herb">{message}</p>}

      <section className="space-y-3">
        <h2 className="font-display text-3xl font-semibold">Payments to confirm</h2>
        {board && board.pendingPayments.length === 0 && (
          <p className="text-sm text-ink-soft">No UPI or cash payments are waiting.</p>
        )}
        <ul className="space-y-3">
          {board?.pendingPayments.map((payment) => (
            <li key={payment.id} className="panel flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-2xl font-semibold">{payment.reference}</p>
                <p className="text-sm text-ink-soft">
                  {payment.paymentMethod === 'UPI' ? `UPI ${payment.upiReference}` : 'Cash code at the counter'} ·{' '}
                  {formatPrice(payment.total)}
                </p>
              </div>
              {payment.paymentMethod === 'UPI' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => run(() => api.reviewUpi(token, payment.id, true), `${payment.reference} is paid.`)}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => run(() => api.reviewUpi(token, payment.id, false), `${payment.reference} was rejected.`)}
                  >
                    Reject
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <form
          className="panel grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault()
            run(
              () => api.confirmCash(token, cash.reference, cash.code),
              'Cash received. The order is in the kitchen queue.',
            )
          }}
        >
          <div className="field">
            <label htmlFor="cash-order">Order number</label>
            <input
              id="cash-order"
              value={cash.reference}
              onChange={(event) => setCash((current) => ({ ...current, reference: event.target.value }))}
              placeholder="SC-1001"
            />
          </div>
          <div className="field">
            <label htmlFor="cash-code">Cash code</label>
            <input
              id="cash-code"
              value={cash.code}
              onChange={(event) => setCash((current) => ({ ...current, code: event.target.value }))}
            />
          </div>
          <button type="submit" className="btn-primary self-end">
            Confirm cash
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-3xl font-semibold">Kitchen queue</h2>
        {board && board.queue.length === 0 && <p className="text-sm text-ink-soft">No paid orders are waiting.</p>}
        <ul className="space-y-3">
          {board?.queue.map((order) => (
            <li key={order.id} className="panel space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl font-semibold">{order.reference}</p>
                  <p className="text-sm text-ink-soft">{statusLabel(order.status)}</p>
                </div>
                <p className="font-semibold">{formatPrice(order.total)}</p>
              </div>
              <ul className="text-sm text-ink-soft">
                {order.items.map((item) => (
                  <li key={item.menuItemId}>
                    {item.quantity} × {item.name}
                  </li>
                ))}
              </ul>
              {order.status !== 'READY' ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    run(
                      () => api.advanceKitchen(token, order.id),
                      order.status === 'QUEUED' ? 'Preparation started.' : 'Marked ready for pickup.',
                    )
                  }
                >
                  {order.status === 'QUEUED' ? 'Start preparing' : 'Mark ready'}
                </button>
              ) : (
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(event) => {
                    event.preventDefault()
                    run(
                      () => api.collectOrder(token, order.id, pickupCodes[order.id] || ''),
                      `${order.reference} collected.`,
                    )
                  }}
                >
                  <input
                    className="rounded-xl border border-line px-3 py-2 text-sm"
                    aria-label={`Pickup code for ${order.reference}`}
                    value={pickupCodes[order.id] || ''}
                    onChange={(event) =>
                      setPickupCodes((current) => ({ ...current, [order.id]: event.target.value }))
                    }
                    placeholder="Pickup code"
                  />
                  <button type="submit" className="btn-primary">
                    Mark collected
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
