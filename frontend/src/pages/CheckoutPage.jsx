import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../lib/format'

export function CheckoutPage() {
  const { token } = useAuth()
  const navigate = useNavigate()
  const [cart, setCart] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    api
      .getCart(token)
      .then(setCart)
      .catch((err) => setError(err.message))
  }, [token])

  async function placeOrder() {
    setError('')
    setSubmitting(true)
    try {
      const order = await api.placeOrder(token)
      navigate(`/orders/${order.id}`, { replace: true })
    } catch (err) {
      setError(err.message || 'The order could not be placed.')
      setSubmitting(false)
    }
  }

  if (!cart) return <p className="text-ink-soft">Preparing checkout…</p>

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHeader
        eyebrow="Checkout"
        title="Confirm your order"
        summary="The kitchen does not see this order until payment is verified."
      />
      {cart.lines.length === 0 ? (
        <div className="panel">
          <Link to="/menu" className="btn-primary">
            Back to the menu
          </Link>
        </div>
      ) : (
        <div className="panel space-y-4">
          <ul className="divide-y divide-line">
            {cart.lines.map((line) => (
              <li key={line.menuItemId} className="flex justify-between gap-4 py-3">
                <span>
                  {line.quantity} × {line.name}
                  {!line.available && <span className="ml-2 text-danger">Sold out</span>}
                </span>
                <span className="font-semibold">{formatPrice(line.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-end justify-between border-t border-line pt-4">
            <span className="text-sm font-bold uppercase tracking-[0.14em] text-ink-soft">Total</span>
            <span className="font-display text-4xl font-semibold">{formatPrice(cart.total)}</span>
          </div>
          {error && (
            <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="btn-primary w-full"
            disabled={submitting || cart.blocked}
            onClick={placeOrder}
          >
            {submitting ? 'Placing order…' : 'Place order'}
          </button>
        </div>
      )}
    </div>
  )
}
