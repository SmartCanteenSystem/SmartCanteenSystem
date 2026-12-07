import { useDeferredValue, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../lib/format'

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { token, isCustomer } = useAuth()
  const [notice, setNotice] = useState('')
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const q = searchParams.get('q') || ''
  const categoryId = searchParams.get('categoryId') || ''
  const availability = searchParams.get('availability') || 'all'
  const deferredQ = useDeferredValue(q)

  useEffect(() => {
    api.listCategories().then(setCategories).catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    api
      .listMenuItems({ q: deferredQ, categoryId, availability })
      .then((result) => {
        if (active) setItems(result)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load the menu.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [deferredQ, categoryId, availability])

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams)
    if (!value || value === 'all') next.delete(key)
    else next.set(key, value)
    setSearchParams(next)
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Canteen menu"
        title="Today’s dishes"
        summary="Search by name, choose a meal category, and see what is still being served."
        aside={
          <p className="text-sm font-semibold text-ink-soft">
            {loading ? 'Updating…' : `${items.length} dishes`}
          </p>
        }
      />

      <div className="space-y-4">
        <div className="field">
          <label htmlFor="search">Search dishes</label>
          <input
            id="search"
            type="search"
            placeholder="Search dosa, thali, coffee"
            value={q}
            onChange={(event) => updateParam('q', event.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Meal categories">
          <button
            type="button"
            className={categoryId ? 'chip' : 'chip-active'}
            onClick={() => updateParam('categoryId', '')}
          >
            All meals
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={categoryId === category.id ? 'chip-active' : 'chip'}
              onClick={() => updateParam('categoryId', category.id)}
            >
              {category.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Availability">
          {[
            ['all', 'All dishes'],
            ['available', 'Being served'],
            ['unavailable', 'Sold out'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={availability === value ? 'chip-active' : 'chip'}
              onClick={() => updateParam('availability', value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && <p className="text-sm font-semibold text-herb">{notice}</p>}
      {error && (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && items.length === 0 && (
        <div className="panel text-center text-ink-soft">No dishes match this search.</div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="panel flex h-full flex-col transition hover:-translate-y-0.5 hover:border-leaf/30"
          >
            <Link
              to={`/menu/${item.id}`}
              state={{ q, categoryId, availability }}
              className="group flex h-full flex-col"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-leaf">
                  {item.categoryName}
                </p>
                <span className={item.available ? 'badge-available' : 'badge-unavailable'}>
                  {item.available ? 'Served' : 'Sold out'}
                </span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-semibold text-ink group-hover:text-leaf">
                {item.name}
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{item.description}</p>
              <p className="mt-5 font-display text-2xl text-ink">{formatPrice(item.price)}</p>
            </Link>
            {item.available && (
              <button
                type="button"
                className="btn-secondary mt-4"
                onClick={async () => {
                  if (!isCustomer) {
                    navigate('/login', { state: { from: '/menu' } })
                    return
                  }
                  try {
                    await api.addToCart(token, item.id, 1)
                    window.dispatchEvent(new Event('cart-changed'))
                    setNotice(`${item.name} added to your cart.`)
                  } catch (err) {
                    setError(err.message)
                  }
                }}
              >
                Add to cart
              </button>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}
