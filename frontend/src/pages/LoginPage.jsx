import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const user = await login({ email, password })
      const fallback =
        user.role === 'ADMINISTRATOR' ? '/admin/items' : user.role === 'STAFF' ? '/kitchen' : '/menu'
      navigate(location.state?.from || fallback, { replace: true })
    } catch (err) {
      setError(err.message || 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-line bg-paper shadow-[0_10px_30px_rgba(36,24,18,0.04)] md:grid-cols-2">
      <div className="hidden bg-ink px-8 py-10 text-paper md:block">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-stone-400">Smart Canteen</p>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight">Welcome back to the counter.</h1>
        <p className="mt-4 text-sm leading-relaxed text-stone-300">
          Sign in to browse today’s menu and keep your account ready for pickup.
        </p>
      </div>
      <form className="space-y-5 px-6 py-8 sm:px-8" onSubmit={handleSubmit}>
        <div className="md:hidden">
          <h1 className="font-display text-4xl font-semibold text-ink">Sign in</h1>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error && (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="text-sm text-ink-soft">
          New here?{' '}
          <Link to="/register" className="font-semibold text-leaf hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  )
}
