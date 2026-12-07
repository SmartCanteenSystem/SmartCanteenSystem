import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { roleLabel } from '../lib/format'

const linkClass = ({ isActive }) =>
  [
    'rounded-full px-3.5 py-2 text-sm font-semibold transition',
    isActive ? 'bg-leaf text-paper' : 'text-ink-soft hover:bg-mist hover:text-ink',
  ].join(' ')

export function Layout() {
  const { user, token, isAuthenticated, isAdmin, isStaff, isCustomer, logout } = useAuth()
  const location = useLocation()
  const [cartCount, setCartCount] = useState(0)

  useEffect(() => {
    if (!isCustomer || !token) {
      setCartCount(0)
      return
    }
    let active = true
    function refresh() {
      api
        .getCart(token)
        .then((cart) => {
          if (active) setCartCount(cart.lines.reduce((sum, line) => sum + line.quantity, 0))
        })
        .catch(() => {
          if (active) setCartCount(0)
        })
    }
    refresh()
    window.addEventListener('cart-changed', refresh)
    return () => {
      active = false
      window.removeEventListener('cart-changed', refresh)
    }
  }, [isCustomer, token, location.pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-leaf font-display text-lg font-semibold text-paper">
              SC
            </span>
            <span>
              <span className="block font-display text-xl font-semibold leading-none text-ink">
                Smart Canteen
              </span>
              <span className="mt-1 block text-[11px] font-bold uppercase tracking-[0.16em] text-ink-soft">
                Counter · Menu · Pickup
              </span>
            </span>
          </Link>

          <nav className="order-3 flex w-full flex-wrap items-center gap-1 sm:order-none sm:w-auto">
            <NavLink to="/menu" className={linkClass}>
              Menu
            </NavLink>
            {isCustomer && (
              <>
                <NavLink to="/cart" className={linkClass}>
                  Cart{cartCount > 0 ? ` (${cartCount})` : ''}
                </NavLink>
                <NavLink to="/orders" className={linkClass}>
                  Orders
                </NavLink>
              </>
            )}
            {isStaff && (
              <NavLink to="/kitchen" className={linkClass}>
                Kitchen
              </NavLink>
            )}
            {isAdmin && (
              <>
                <NavLink to="/admin/categories" className={linkClass}>
                  Categories
                </NavLink>
                <NavLink to="/admin/items" className={linkClass}>
                  Dishes
                </NavLink>
              </>
            )}
            {!isAuthenticated && (
              <>
                <NavLink to="/login" className={linkClass}>
                  Sign in
                </NavLink>
                <NavLink to="/register" className={linkClass}>
                  Register
                </NavLink>
              </>
            )}
          </nav>

          {isAuthenticated && (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold text-ink">{user.fullName}</p>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                  {roleLabel(user.role)}
                </p>
              </div>
              <button type="button" className="btn-secondary" onClick={logout}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-ink text-paper">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6">
          <div>
            <p className="font-display text-2xl font-semibold">Smart Canteen</p>
            <p className="mt-2 text-sm leading-relaxed text-stone-300">
              Fresh meals from the campus counter. Check availability before you walk over.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-stone-400">Service</p>
            <ul className="mt-3 space-y-1.5 text-sm text-stone-200">
              <li>Breakfast · 8:00 – 11:00</li>
              <li>Lunch · 12:00 – 15:00</li>
              <li>Snacks & drinks · 15:00 – 19:00</li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-stone-400">Counter</p>
            <ul className="mt-3 space-y-1.5 text-sm text-stone-200">
              <li>Campus canteen counter</li>
              <li>Menu updates as dishes sell out</li>
              <li>Ask the desk if a dish shows sold out</li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}
