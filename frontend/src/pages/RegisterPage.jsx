import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const CUSTOMER_ROLES = [
  { value: 'STUDENT', label: 'Student' },
  { value: 'TEACHER', label: 'Teacher' },
  { value: 'GENERAL_CUSTOMER', label: 'Visitor' },
]

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'STUDENT',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function updateField(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await register(form)
      navigate('/menu', { replace: true })
    } catch (err) {
      setError(err.message || 'Unable to register.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="panel space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">New account</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-ink">Join the canteen</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Students, teachers, and visitors can register to follow the menu.
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="fullName">Full name</label>
            <input id="fullName" required value={form.fullName} onChange={updateField('fullName')} />
          </div>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={updateField('email')}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={form.password}
              onChange={updateField('password')}
            />
          </div>
          <div className="field">
            <label htmlFor="role">I am a</label>
            <select id="role" value={form.role} onChange={updateField('role')}>
              {CUSTOMER_ROLES.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </div>
          {error && (
            <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="text-sm text-ink-soft">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-leaf hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
