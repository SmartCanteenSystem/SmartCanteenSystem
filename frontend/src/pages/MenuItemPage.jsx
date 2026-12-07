import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../lib/format'

export function MenuItemPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { token, isCustomer } = useAuth()
  const [item, setItem] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .getMenuItem(id)
      .then((result) => {
        if (active) setItem(result)
      })
      .catch((err) => {
        if (active) setError(err.message || 'This dish is no longer on the menu.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  const backParams = new URLSearchParams()
  if (location.state?.q) backParams.set('q', location.state.q)
  if (location.state?.categoryId) backParams.set('categoryId', location.state.categoryId)
  if (location.state?.availability && location.state.availability !== 'all') {
    backParams.set('availability', location.state.availability)
  }
  const backTo = `/menu${backParams.toString() ? `?${backParams}` : ''}`

  if (loading) return <p className="text-ink-soft">Opening dish…</p>

  if (error) {
    return (
      <div className="panel max-w-xl space-y-4">
        <h1 className="font-display text-3xl font-semibold text-ink">Dish unavailable</h1>
        <p className="text-ink-soft">{error}</p>
        <Link to="/menu" className="btn-secondary">
          Back to menu
        </Link>
      </div>
    )
  }

  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <Link to={backTo} className="text-sm font-semibold text-leaf hover:underline">
        Back to menu
      </Link>
      <div className="panel space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">
              {item.categoryName}
            </p>
            <h1 className="mt-2 font-display text-5xl font-semibold text-ink">{item.name}</h1>
          </div>
          <span className={item.available ? 'badge-available' : 'badge-unavailable'}>
            {item.available ? 'Served' : 'Sold out'}
          </span>
        </div>
        <p className="text-lg leading-relaxed text-ink-soft">{item.description}</p>
        <p className="font-display text-4xl text-ink">{formatPrice(item.price)}</p>
        {error && <p className="text-sm text-danger">{error}</p>}
        {notice && <p className="text-sm font-semibold text-herb">{notice}</p>}
        {item.available ? (
          <div className="flex flex-wrap items-center gap-3">
            <label className="field w-28">
              <span className="sr-only">Quantity</span>
              <select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}>
                {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                if (!isCustomer) {
                  navigate('/login', { state: { from: `/menu/${item.id}` } })
                  return
                }
                try {
                  await api.addToCart(token, item.id, quantity)
                  window.dispatchEvent(new Event('cart-changed'))
                  setNotice('Added to your cart.')
                } catch (err) {
                  setError(err.message)
                }
              }}
            >
              Add to cart
            </button>
          </div>
        ) : (
          <p className="text-sm font-semibold text-brass">This dish is sold out.</p>
        )}
      </div>
    </article>
  )
}
