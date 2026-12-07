import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute({ children, allow = 'customer' }) {
  const { loading, isAuthenticated, isAdmin, isStaff, isCustomer } = useAuth()
  const location = useLocation()
  const allowed =
    (allow === 'admin' && isAdmin) ||
    (allow === 'staff' && isStaff) ||
    (allow === 'customer' && isCustomer)

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center text-ink-soft">
        Checking your session…
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (!allowed) {
    return <Navigate to="/menu" replace />
  }

  return children
}
