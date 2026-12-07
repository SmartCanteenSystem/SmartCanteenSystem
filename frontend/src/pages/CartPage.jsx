import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../lib/format'

export function CartPage() {
  const { token } = useAuth()
  const [cart, setCart] = useState(null)
  const [error, setError] = useState('')

  async function refresh() {
    setCart(await api.getCart(token))
  }

  useEffect(() => {
    refresh().catch((err) => setError(err.message))
  }, [token])

  async function changeQuantity(line, quantity) {
    setError('')
    try {
      setCart(await api.updateCartLine(token, line.menuItemId, quantity))
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeLine(line) {
    setError('')
    try {
      setCart(await api.removeCartLine(token, line.menuItemId))
    } catch (err) {
      setError(err.message)
    }
  }

  if (!cart) return <p className="text-ink-soft">Opening your cart…</p>

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Your tray"
        title="Cart"
        summary="Quantities and prices come from the counter. Sold-out dishes must be removed before checkout."
      />
      {error && (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {cart.lines.length === 0 ? (
        <div className="panel space-y-4">
          <p className="text-ink-soft">Your cart is empty.</p>
          <Link to="/menu" className="btn-primary">
            Browse the menu
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          <ul className="space-y-3">
            {cart.lines.map((line) => (
              <li key={line.menuItemId} className="panel flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-display text-2xl font-semibold text-ink">{line.name}</p>
                  <p className="text-sm text-ink-soft">{formatPrice(line.unitPrice)} each</p>
                  {!line.available && <p className="mt-1 text-sm font-semibold text-danger">Sold out</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => changeQuantity(line, line.quantity - 1)}
                    disabled={line.quantity <= 1}
                  >
                    −
                  </button>
                  <span className="w-8 text-center font-semibold">{line.quantity}</span>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => changeQuantity(line, line.quantity + 1)}
                    disabled={line.quantity >= 10}
                  >
                    +
                  </button>
                  <button type="button" className="btn-danger" onClick={() => removeLine(line)}>
                    Remove
                  </button>
                </div>
                <p className="font-display text-2xl">{formatPrice(line.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <aside className="panel h-fit space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">To pay</p>
            <p className="font-display text-4xl font-semibold">{formatPrice(cart.total)}</p>
            {cart.blocked ? (
              <p className="text-sm text-danger">Remove sold-out dishes to continue.</p>
            ) : (
              <Link to="/checkout" className="btn-primary w-full">
                Review order
              </Link>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
