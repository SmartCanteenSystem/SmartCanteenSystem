import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const emptyForm = { name: '', description: '', sortOrder: 1 }

export function AdminCategoriesPage() {
  const { token } = useAuth()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  async function refresh() {
    setLoading(true)
    try {
      setCategories(await api.listCategories())
    } catch (err) {
      setError(err.message || 'Unable to load categories.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  function startEdit(category) {
    setEditingId(category.id)
    setForm({
      name: category.name,
      description: category.description || '',
      sortOrder: category.sortOrder,
    })
    setError('')
    setMessage('')
  }

  function resetForm() {
    setEditingId(null)
    setForm(emptyForm)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    try {
      if (editingId) {
        await api.updateCategory(token, editingId, form)
        setMessage('Category updated.')
      } else {
        await api.createCategory(token, form)
        setMessage('Category created.')
      }
      resetForm()
      await refresh()
    } catch (err) {
      setError(err.message || 'Save failed.')
    }
  }

  async function handleDelete(category) {
    if (!window.confirm(`Remove category “${category.name}”?`)) return
    setError('')
    setMessage('')
    try {
      await api.deleteCategory(token, category.id)
      setMessage('Category removed.')
      if (editingId === category.id) resetForm()
      await refresh()
    } catch (err) {
      setError(err.message || 'Delete failed.')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-leaf">Kitchen desk</p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-ink sm:text-5xl">Meal categories</h1>
        <p className="mt-3 max-w-2xl text-ink-soft">
          Group dishes the way the counter serves them. A category with dishes on the menu stays in place.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <form className="panel space-y-4" onSubmit={handleSubmit}>
          <h2 className="font-display text-2xl font-semibold">
            {editingId ? 'Edit category' : 'Add a category'}
          </h2>
          <div className="field">
            <label htmlFor="category-name">Name</label>
            <input
              id="category-name"
              required
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="category-description">Description</label>
            <textarea
              id="category-description"
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({ ...current, description: event.target.value }))
              }
            />
          </div>
          <div className="field">
            <label htmlFor="category-sort">Sort order</label>
            <input
              id="category-sort"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(event) =>
                setForm((current) => ({ ...current, sortOrder: Number(event.target.value) }))
              }
            />
          </div>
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
              {editingId ? 'Save category' : 'Add category'}
            </button>
            {editingId && (
              <button type="button" className="btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="panel space-y-3">
          <h2 className="font-display text-2xl font-semibold">On the board</h2>
          {loading && <p className="text-ink-soft">Loading…</p>}
          {!loading && categories.length === 0 && (
            <p className="text-ink-soft">No categories yet.</p>
          )}
          <ul className="space-y-3">
            {categories.map((category) => (
              <li
                key={category.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-paper px-4 py-3"
              >
                <div>
                  <p className="font-semibold text-ink">{category.name}</p>
                  <p className="text-sm text-ink-soft">{category.description || 'No description'}</p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-leaf">
                    Sort {category.sortOrder}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary" onClick={() => startEdit(category)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => handleDelete(category)}
                  >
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
