import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../lib/format'

const services = [
  { meal: 'Breakfast', hours: '8:00 – 11:00', note: 'Morning plates from the hot counter' },
  { meal: 'Lunch', hours: '12:00 – 15:00', note: 'Full meals through the afternoon rush' },
  { meal: 'Evening', hours: '15:00 – 19:00', note: 'Snacks and drinks until close' },
]

export function HomePage() {
  const { isAuthenticated, isAdmin } = useAuth()
  const [featured, setFeatured] = useState([])
  const [loadingMenu, setLoadingMenu] = useState(true)

  useEffect(() => {
    let active = true
    api
      .listMenuItems({ availability: 'available' })
      .then((items) => {
        if (active) setFeatured(items.slice(0, 4))
      })
      .catch(() => {
        if (active) setFeatured([])
      })
      .finally(() => {
        if (active) setLoadingMenu(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-leaf">Today’s counter</p>
          <h1 className="mt-3 max-w-xl font-display text-5xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Fresh food, ready when you are.
          </h1>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-ink-soft">
            See what the canteen is serving, check prices, and know which dishes are still
            available.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/menu" className="btn-primary">
              View today’s menu
            </Link>
            {!isAuthenticated && (
              <Link to="/login" className="btn-secondary">
                Sign in
              </Link>
            )}
            {isAdmin && (
              <Link to="/admin/items" className="btn-secondary">
                Manage dishes
              </Link>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl bg-ink text-paper">
          <div className="border-b border-white/10 px-6 py-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-stone-400">
              Available now
            </p>
            <p className="mt-2 font-display text-3xl font-semibold">From the menu</p>
          </div>
          {loadingMenu ? (
            <p className="px-6 py-8 text-sm text-stone-300">Loading today’s dishes…</p>
          ) : featured.length === 0 ? (
            <p className="px-6 py-8 text-sm text-stone-300">Nothing is being served right now.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {featured.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/menu/${item.id}`}
                    className="flex items-baseline justify-between gap-4 px-6 py-4 hover:bg-white/5"
                  >
                    <span>
                      <span className="block font-display text-xl">{item.name}</span>
                      <span className="text-xs uppercase tracking-[0.12em] text-stone-400">
                        {item.categoryName}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-amber-100">{formatPrice(item.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {services.map((service) => (
          <article key={service.meal} className="panel">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">{service.hours}</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-ink">{service.meal}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{service.note}</p>
          </article>
        ))}
      </section>
    </div>
  )
}
