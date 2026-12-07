import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { formatPrice, statusLabel } from '../lib/format'

export function OrdersPage() {
  const { token } = useAuth()
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .listMyOrders(token)
      .then(setOrders)
      .catch((err) => setError(err.message))
  }, [token])

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Your counter" title="Orders" summary="Payment, kitchen progress, and pickup stay with each order." />
      {error && <p className="text-danger">{error}</p>}
      {orders && orders.length === 0 && (
        <div className="panel space-y-4">
          <p className="text-ink-soft">You have not placed an order yet.</p>
          <Link to="/menu" className="btn-primary">
            Order from the menu
          </Link>
        </div>
      )}
      <ul className="space-y-3">
        {orders?.map((order) => (
          <li key={order.id}>
            <Link to={`/orders/${order.id}`} className="panel flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-2xl font-semibold">{order.reference}</p>
                <p className="text-sm text-ink-soft">{statusLabel(order.status)}</p>
              </div>
              <p className="font-semibold">{formatPrice(order.total)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
