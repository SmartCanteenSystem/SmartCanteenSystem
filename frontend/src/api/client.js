import { mockApi } from './mockStore'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
const TOKEN_KEY = 'smart-canteen-token'

export function getStoredToken() {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token)
  else sessionStorage.removeItem(TOKEN_KEY)
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    let message = 'Request failed.'
    try {
      const payload = await response.json()
      message = payload.message || payload.error || message
    } catch {
      /* ignore parse errors */
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }

  if (response.status === 204) return null
  return response.json()
}

export const api = {
  register(payload) {
    if (USE_MOCK) return mockApi.register(payload)
    return request('/auth/register', { method: 'POST', body: payload })
  },

  login(payload) {
    if (USE_MOCK) return mockApi.login(payload)
    return request('/auth/login', { method: 'POST', body: payload })
  },

  me(token) {
    if (USE_MOCK) return mockApi.me(token)
    return request('/auth/me', { token })
  },

  logout(token) {
    if (USE_MOCK) return mockApi.logout(token)
    return request('/auth/logout', { method: 'POST', token })
  },

  listCategories() {
    if (USE_MOCK) return mockApi.listCategories()
    return request('/categories')
  },

  listMenuItems(params) {
    if (USE_MOCK) return mockApi.listMenuItems(params)
    const query = new URLSearchParams()
    if (params?.q) query.set('q', params.q)
    if (params?.categoryId) query.set('categoryId', params.categoryId)
    if (params?.availability && params.availability !== 'all') {
      query.set('availability', params.availability)
    }
    const suffix = query.toString() ? `?${query}` : ''
    return request(`/menu-items${suffix}`)
  },

  getMenuItem(id) {
    if (USE_MOCK) return mockApi.getMenuItem(id)
    return request(`/menu-items/${id}`)
  },

  createCategory(token, payload) {
    if (USE_MOCK) return mockApi.createCategory(token, payload)
    return request('/admin/categories', { method: 'POST', body: payload, token })
  },

  updateCategory(token, id, payload) {
    if (USE_MOCK) return mockApi.updateCategory(token, id, payload)
    return request(`/admin/categories/${id}`, { method: 'PUT', body: payload, token })
  },

  deleteCategory(token, id) {
    if (USE_MOCK) return mockApi.deleteCategory(token, id)
    return request(`/admin/categories/${id}`, { method: 'DELETE', token })
  },

  createMenuItem(token, payload) {
    if (USE_MOCK) return mockApi.createMenuItem(token, payload)
    return request('/admin/menu-items', { method: 'POST', body: payload, token })
  },

  updateMenuItem(token, id, payload) {
    if (USE_MOCK) return mockApi.updateMenuItem(token, id, payload)
    return request(`/admin/menu-items/${id}`, { method: 'PUT', body: payload, token })
  },

  setMenuItemAvailability(token, id, available) {
    if (USE_MOCK) return mockApi.setMenuItemAvailability(token, id, available)
    return request(`/admin/menu-items/${id}/availability`, {
      method: 'PATCH',
      body: { available },
      token,
    })
  },

  deleteMenuItem(token, id) {
    if (USE_MOCK) return mockApi.deleteMenuItem(token, id)
    return request(`/admin/menu-items/${id}`, { method: 'DELETE', token })
  },

  getCart(token) {
    if (USE_MOCK) return mockApi.getCart(token)
    return request('/cart', { token })
  },

  addToCart(token, menuItemId, quantity) {
    if (USE_MOCK) return mockApi.addToCart(token, menuItemId, quantity)
    return request('/cart/items', { method: 'POST', body: { menuItemId, quantity }, token })
  },

  updateCartLine(token, menuItemId, quantity) {
    if (USE_MOCK) return mockApi.updateCartLine(token, menuItemId, quantity)
    return request(`/cart/items/${menuItemId}`, { method: 'PATCH', body: { quantity }, token })
  },

  removeCartLine(token, menuItemId) {
    if (USE_MOCK) return mockApi.removeCartLine(token, menuItemId)
    return request(`/cart/items/${menuItemId}`, { method: 'DELETE', token })
  },

  placeOrder(token) {
    if (USE_MOCK) return mockApi.placeOrder(token)
    return request('/orders', { method: 'POST', token })
  },

  listMyOrders(token) {
    if (USE_MOCK) return mockApi.listMyOrders(token)
    return request('/orders', { token })
  },

  getOrder(token, id) {
    if (USE_MOCK) return mockApi.getOrder(token, id)
    return request(`/orders/${id}`, { token })
  },

  payWithTestCard(token, id) {
    if (USE_MOCK) return mockApi.payWithTestCard(token, id)
    return request(`/orders/${id}/payments/razorpay`, { method: 'POST', token })
  },

  submitUpi(token, id, reference) {
    if (USE_MOCK) return mockApi.submitUpi(token, id, reference)
    return request(`/orders/${id}/payments/upi`, { method: 'POST', body: { reference }, token })
  },

  issueCashCode(token, id) {
    if (USE_MOCK) return mockApi.issueCashCode(token, id)
    return request(`/orders/${id}/payments/cash-code`, { method: 'POST', token })
  },

  cancelOrder(token, id) {
    if (USE_MOCK) return mockApi.cancelOrder(token, id)
    return request(`/orders/${id}/cancel`, { method: 'POST', token })
  },

  listKitchen(token) {
    if (USE_MOCK) return mockApi.listKitchen(token)
    return request('/kitchen', { token })
  },

  reviewUpi(token, id, approve) {
    if (USE_MOCK) return mockApi.reviewUpi(token, id, approve)
    return request(`/kitchen/upi/${id}`, { method: 'POST', body: { approve }, token })
  },

  confirmCash(token, reference, code) {
    if (USE_MOCK) return mockApi.confirmCash(token, reference, code)
    return request('/kitchen/cash', { method: 'POST', body: { reference, code }, token })
  },

  advanceKitchen(token, id) {
    if (USE_MOCK) return mockApi.advanceKitchen(token, id)
    return request(`/kitchen/orders/${id}/advance`, { method: 'POST', token })
  },

  collectOrder(token, id, pickupCode) {
    if (USE_MOCK) return mockApi.collectOrder(token, id, pickupCode)
    return request(`/kitchen/orders/${id}/collect`, { method: 'POST', body: { pickupCode }, token })
  },
}

export const isMockMode = USE_MOCK
