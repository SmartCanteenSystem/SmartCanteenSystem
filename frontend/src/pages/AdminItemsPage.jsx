import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const emptyForm = {
  name: '',
  description: '',
  categoryId: '',
  price: '',
  available: true,
}

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(price)
}

export function AdminItemsPage() {
  const { token } = useAuth()
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  async function refresh() {
    setLoading(true)
    try {
      const [nextCategories, nextItems] = await Promise.all([
        api.listCategories(),
        api.listMenuItems({ availability: 'all' }),
      ])
      setCategories(nextCategories)
      setItems(nextItems)
      setForm((current) => ({
        ...current,
        categoryId: current.categoryId || nextCategories[0]?.id || '',
      }))
    } catch (err) {
      setError(err.message || 'Unable to load catalog.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  function startEdit(item) {
    setEditingId(item.id)
    setForm({
      name: item.name,
      description: item.description || '',
      categoryId: item.categoryId,
      price: String(item.price),
      available: item.available,
    })
    setError('')
    setMessage('')
  }

  function resetForm() {
    setEditingId(null)
    setForm({
      ...emptyForm,
      categoryId: categories[0]?.id || '',
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    const payload = {
      ...form,
      price: Number(form.price),
    }
    try {
      if (editingId) {
        await api.updateMenuItem(token, editingId, payload)
        setMessage('Menu item updated.')
      } else {
        await api.createMenuItem(token, payload)
        setMessage('Menu item created.')
      }
      resetForm()
      await refresh()
    } catch (err) {
      setError(err.message || 'Save failed.')
    }
  }

  async function toggleAvailability(item) {
    setError('')
    setMessage('')
    try {
      await api.setMenuItemAvailability(token, item.id, !item.available)
      setMessage(`${item.name} marked ${item.available ? 'unavailable' : 'available'}.`)
      await refresh()
    } catch (err) {
      setError(err.message || 'Availability update failed.')
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Remove “${item.name}” from the menu?`)) return
    setError('')
    setMessage('')
    try {
      await api.deleteMenuItem(token, item.id)
      setMessage('Menu item removed.')
      if (editingId === item.id) resetForm()
      await refresh()
    } catch (err) {
      setError(err.message || 'Delete failed.')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">Kitchen desk</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-ink sm:text-5xl">Dishes</h1>
        <p className="mt-3 max-w-2xl text-ink-soft">
          Add a dish, change its price, or mark it sold out. The customer menu shows the same list.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <form className="panel space-y-4" onSubmit={handleSubmit}>
          <h2 className="font-display text-2xl font-semibold">
            {editingId ? 'Edit dish' : 'Add a dish'}
          </h2>
          <div className="field">
            <label htmlFor="item-name">Dish name</label>
            <input
              id="item-name"
              required
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="item-description">Description</label>
            <textarea
              id="item-description"
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          </div>
          <div className="field">
            <label htmlFor="item-category">Category</label>
            <select
              id="item-category"
              required
              value={form.categoryId}
              onChange={(event) =>
                setForm((current) => ({ ...current, categoryId: event.target.value }))
              }
            >
              <option value="" disabled>
                Select category
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="item-price">Price (INR)</label>
            <input
              id="item-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.price}
              onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
            <input
              type="checkbox"
              checked={form.available}
              onChange={(event) =>
                setForm((current) => ({ ...current, available: event.target.checked }))
              }
            />
            Being served today
          </label>
          {error && (
            <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-leaf-deep">{message}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary">
              {editingId ? 'Save dish' : 'Add dish'}
            </button>
            {editingId && (
              <button type="button" className="btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="panel space-y-3">
          <h2 className="font-display text-2xl font-semibold">On the menu</h2>
          {loading && <p className="text-ink-soft">Loading…</p>}
          {!loading && items.length === 0 && <p className="text-ink-soft">No menu items yet.</p>}
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-lg border border-line bg-paper px-4 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-leaf">
                      {item.categoryName}
                    </p>
                    <p className="font-semibold text-ink">{item.name}</p>
                    <p className="text-sm text-ink-soft">{item.description}</p>
                    <p className="mt-1 font-semibold">{formatPrice(item.price)}</p>
                  </div>
                  <span className={item.available ? 'badge-available' : 'badge-unavailable'}>
                    {item.available ? 'Served' : 'Sold out'}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary" onClick={() => startEdit(item)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => toggleAvailability(item)}
                  >
                    Mark {item.available ? 'sold out' : 'served'}
                  </button>
                  <button type="button" className="btn-danger" onClick={() => handleDelete(item)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
