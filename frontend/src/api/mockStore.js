const STORAGE_KEY = 'smart-canteen-mock-v1'

const seedCategories = [
  {
    id: '11111111-1111-1111-1111-111111111101',
    name: 'Breakfast',
    description: 'Morning staples ready before first lecture',
    sortOrder: 1,
  },
  {
    id: '11111111-1111-1111-1111-111111111102',
    name: 'Mains',
    description: 'Hot plates for lunch and evening rush',
    sortOrder: 2,
  },
  {
    id: '11111111-1111-1111-1111-111111111103',
    name: 'Snacks',
    description: 'Quick bites between classes',
    sortOrder: 3,
  },
  {
    id: '11111111-1111-1111-1111-111111111104',
    name: 'Beverages',
    description: 'Tea, coffee, and cold drinks',
    sortOrder: 4,
  },
]

const seedItems = [
  {
    id: '22222222-2222-2222-2222-222222222201',
    categoryId: '11111111-1111-1111-1111-111111111101',
    name: 'Masala Dosa',
    description: 'Crisp dosa with potato filling and chutney',
    price: 60,
    available: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222202',
    categoryId: '11111111-1111-1111-1111-111111111101',
    name: 'Poha',
    description: 'Flattened rice with peanuts and lemon',
    price: 35,
    available: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222203',
    categoryId: '11111111-1111-1111-1111-111111111102',
    name: 'Veg Thali',
    description: 'Roti, dal, sabzi, rice, and salad',
    price: 90,
    available: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222204',
    categoryId: '11111111-1111-1111-1111-111111111102',
    name: 'Paneer Wrap',
    description: 'Grilled paneer wrap with mint yogurt',
    price: 75,
    available: false,
  },
  {
    id: '22222222-2222-2222-2222-222222222205',
    categoryId: '11111111-1111-1111-1111-111111111103',
    name: 'Samosa Plate',
    description: 'Two samosas with green chutney',
    price: 30,
    available: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222206',
    categoryId: '11111111-1111-1111-1111-111111111103',
    name: 'Veg Sandwich',
    description: 'Toasted sandwich with seasonal vegetables',
    price: 45,
    available: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222207',
    categoryId: '11111111-1111-1111-1111-111111111104',
    name: 'Filter Coffee',
    description: 'South Indian style filter coffee',
    price: 25,
    available: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222208',
    categoryId: '11111111-1111-1111-1111-111111111104',
    name: 'Fresh Lime Soda',
    description: 'Sweet or salted lime soda',
    price: 30,
    available: true,
  },
]

const customerRoles = new Set(['STUDENT', 'TEACHER', 'GENERAL_CUSTOMER'])
const privilegedRoles = new Set(['STAFF', 'ADMINISTRATOR'])

function createId() {
  return crypto.randomUUID()
}

function normalizeEmail(email) {
  return email.trim().toLowerCase()
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw) {
    try {
      return ensureShape(JSON.parse(raw))
    } catch {
      localStorage.removeItem(STORAGE_KEY)
    }
  }

  const initial = ensureShape({
    users: [
      {
        id: '33333333-3333-3333-3333-333333333301',
        email: 'admin@smartcanteen.local',
        password: 'Admin@12345',
        fullName: 'Campus Admin',
        role: 'ADMINISTRATOR',
      },
      {
        id: '33333333-3333-3333-3333-333333333302',
        email: 'student@smartcanteen.local',
        password: 'Student@12345',
        fullName: 'Demo Student',
        role: 'STUDENT',
      },
    ],
    categories: seedCategories,
    items: seedItems,
    session: null,
    sessions: {},
    carts: [],
    orders: [],
    nextOrder: 1001,
  })
  saveState(initial)
  return initial
}

function ensureShape(state) {
  state.sessions ??= {}
  state.carts ??= []
  state.orders ??= []
  state.nextOrder ??= 1001
  if (state.session?.token && state.session.userId && !state.sessions[state.session.token]) {
    state.sessions[state.session.token] = state.session.userId
  }
  if (!state.users.some((user) => user.role === 'STAFF')) {
    state.users.push({
      id: '33333333-3333-3333-3333-333333333303',
      email: 'staff@smartcanteen.local',
      password: 'Staff@12345',
      fullName: 'Counter Staff',
      role: 'STAFF',
    })
  }
  return state
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function delay(result, ms = 180) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(result), ms)
  })
}

function fail(message, status = 400) {
  const error = new Error(message)
  error.status = status
  throw error
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  }
}

function enrichItem(item, categories) {
  const category = categories.find((entry) => entry.id === item.categoryId)
  return {
    ...item,
    categoryName: category?.name ?? 'Uncategorized',
  }
}

function rememberSession(state, user) {
  const token = `mock-${user.id}`
  state.sessions[token] = user.id
  state.session = { token, userId: user.id }
  return token
}

function userFromToken(state, token) {
  const userId = token ? state.sessions?.[token] : null
  if (!userId) fail('Sign in to continue.', 401)
  const user = state.users.find((entry) => entry.id === userId)
  if (!user) fail('Sign in to continue.', 401)
  return user
}

function requireRole(user, roles, message) {
  if (!roles.has(user.role)) fail(message, 403)
}

function cartFor(state, userId) {
  let cart = state.carts.find((entry) => entry.userId === userId)
  if (!cart) {
    cart = { userId, lines: [] }
    state.carts.push(cart)
  }
  return cart
}

function presentCart(state, cart) {
  const lines = cart.lines.map((line) => {
    const item = state.items.find((entry) => entry.id === line.menuItemId)
    const unitPrice = item?.price ?? line.unitPrice ?? 0
    return {
      menuItemId: line.menuItemId,
      name: item?.name ?? 'Removed dish',
      quantity: line.quantity,
      unitPrice,
      lineTotal: roundMoney(unitPrice * line.quantity),
      available: Boolean(item?.available),
    }
  })
  const blocked = lines.some((line) => !line.available || line.quantity < 1)
  return {
    lines,
    total: roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0)),
    blocked,
  }
}

function roundMoney(value) {
  return Math.round(value * 100) / 100
}

function presentOrder(order, { includeCashCode = false } = {}) {
  const copy = {
    id: order.id,
    reference: order.reference,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    items: order.items,
    total: order.total,
    history: order.history,
    upiReference: order.upiReference || '',
    pickupCode: order.status === 'READY' || order.status === 'COLLECTED' ? order.pickupCode : '',
    createdAt: order.createdAt,
  }
  if (includeCashCode && order.paymentMethod === 'CASH' && order.paymentStatus !== 'VERIFIED') {
    copy.cashCode = order.cashCode
    copy.cashCodeExpiresAt = order.cashCodeExpiresAt
  }
  return copy
}

function pushHistory(order, status, actorName) {
  order.status = status
  order.history.push({ status, at: new Date().toISOString(), actor: actorName })
}

function assertKitchenEligible(order) {
  if (order.paymentStatus !== 'VERIFIED') {
    fail('This order cannot enter the kitchen until payment is verified.', 409)
  }
}

export const mockApi = {
  async register({ email, password, fullName, role }) {
    const state = loadState()
    const normalized = normalizeEmail(email)

    if (!email || !password || !fullName || !role) {
      fail('All registration fields are required.')
    }
    if (!customerRoles.has(role)) {
      fail('Public registration only allows customer roles.', 403)
    }
    if (privilegedRoles.has(role)) {
      fail('Staff and administrator accounts cannot be self-registered.', 403)
    }
    if (state.users.some((user) => normalizeEmail(user.email) === normalized)) {
      fail('An account with this email already exists.', 409)
    }
    if (password.length < 8) {
      fail('Password must be at least 8 characters.')
    }

    const user = {
      id: createId(),
      email: normalized,
      password,
      fullName: fullName.trim(),
      role,
    }
    state.users.push(user)
    const token = rememberSession(state, user)
    saveState(state)

    return delay({
      accessToken: token,
      user: publicUser(user),
    })
  },

  async login({ email, password }) {
    const state = loadState()
    const normalized = normalizeEmail(email)
    const user = state.users.find(
      (entry) => normalizeEmail(entry.email) === normalized && entry.password === password,
    )
    if (!user) {
      fail('Invalid email or password.', 401)
    }
    const token = rememberSession(state, user)
    saveState(state)
    return delay({
      accessToken: token,
      user: publicUser(user),
    })
  },

  async me(token) {
    const state = loadState()
    return delay(publicUser(userFromToken(state, token)))
  },

  async logout(token) {
    const state = loadState()
    if (token && state.sessions) delete state.sessions[token]
    if (state.session?.token === token) state.session = null
    saveState(state)
    return delay({ ok: true })
  },

  async listCategories() {
    const state = loadState()
    return delay([...state.categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)))
  },

  async listMenuItems({ q = '', categoryId = '', availability = 'all' } = {}) {
    const state = loadState()
    const query = q.trim().toLowerCase()
    const filtered = state.items
      .filter((item) => {
        if (categoryId && item.categoryId !== categoryId) return false
        if (availability === 'available' && !item.available) return false
        if (availability === 'unavailable' && item.available) return false
        if (!query) return true
        return (
          item.name.toLowerCase().includes(query) ||
          (item.description ?? '').toLowerCase().includes(query)
        )
      })
      .map((item) => enrichItem(item, state.categories))
      .sort((a, b) => a.name.localeCompare(b.name))
    return delay(filtered)
  },

  async getMenuItem(id) {
    const state = loadState()
    const item = state.items.find((entry) => entry.id === id)
    if (!item) fail('Menu item not found.', 404)
    return delay(enrichItem(item, state.categories))
  },

  async createCategory(token, payload) {
    await this.me(token)
    const state = loadState()
    const user = userFromToken(state, token)
    if (user.role !== 'ADMINISTRATOR') fail('Administrator access required.', 403)
    const name = payload.name?.trim()
    if (!name) fail('Category name is required.')
    if (state.categories.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
      fail('A category with this name already exists.', 409)
    }
    const category = {
      id: createId(),
      name,
      description: payload.description?.trim() || '',
      sortOrder: Number(payload.sortOrder ?? state.categories.length + 1),
    }
    state.categories.push(category)
    saveState(state)
    return delay(category)
  },

  async updateCategory(token, id, payload) {
    await this.me(token)
    const state = loadState()
    const user = userFromToken(state, token)
    if (user.role !== 'ADMINISTRATOR') fail('Administrator access required.', 403)
    const category = state.categories.find((entry) => entry.id === id)
    if (!category) fail('Category not found.', 404)
    const name = payload.name?.trim()
    if (!name) fail('Category name is required.')
    if (
      state.categories.some(
        (entry) => entry.id !== id && entry.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      fail('A category with this name already exists.', 409)
    }
    category.name = name
    category.description = payload.description?.trim() || ''
    category.sortOrder = Number(payload.sortOrder ?? category.sortOrder)
    saveState(state)
    return delay(category)
  },

  async deleteCategory(token, id) {
    await this.me(token)
    const state = loadState()
    const user = userFromToken(state, token)
    if (user.role !== 'ADMINISTRATOR') fail('Administrator access required.', 403)
    const inUse = state.items.some((item) => item.categoryId === id)
    if (inUse) fail('Remove or reassign menu items before deleting this category.', 409)
    state.categories = state.categories.filter((entry) => entry.id !== id)
    saveState(state)
    return delay({ ok: true })
  },

  async createMenuItem(token, payload) {
    await this.me(token)
    const state = loadState()
    const user = userFromToken(state, token)
    if (user.role !== 'ADMINISTRATOR') fail('Administrator access required.', 403)
    const name = payload.name?.trim()
    const price = Number(payload.price)
    if (!name) fail('Item name is required.')
    if (!payload.categoryId) fail('Category is required.')
    if (!state.categories.some((entry) => entry.id === payload.categoryId)) {
      fail('Unknown category.', 400)
    }
    if (Number.isNaN(price) || price < 0) fail('Price must be zero or greater.')
    const item = {
      id: createId(),
      categoryId: payload.categoryId,
      name,
      description: payload.description?.trim() || '',
      price,
      available: Boolean(payload.available ?? true),
    }
    state.items.push(item)
    saveState(state)
    return delay(enrichItem(item, state.categories))
  },

  async updateMenuItem(token, id, payload) {
    await this.me(token)
    const state = loadState()
    const user = userFromToken(state, token)
    if (user.role !== 'ADMINISTRATOR') fail('Administrator access required.', 403)
    const item = state.items.find((entry) => entry.id === id)
    if (!item) fail('Menu item not found.', 404)
    const name = payload.name?.trim()
    const price = Number(payload.price)
    if (!name) fail('Item name is required.')
    if (!payload.categoryId) fail('Category is required.')
    if (!state.categories.some((entry) => entry.id === payload.categoryId)) {
      fail('Unknown category.', 400)
    }
    if (Number.isNaN(price) || price < 0) fail('Price must be zero or greater.')
    item.name = name
    item.description = payload.description?.trim() || ''
    item.categoryId = payload.categoryId
    item.price = price
    if (typeof payload.available === 'boolean') item.available = payload.available
    saveState(state)
    return delay(enrichItem(item, state.categories))
  },

  async setMenuItemAvailability(token, id, available) {
    await this.me(token)
    const state = loadState()
    const user = userFromToken(state, token)
    if (user.role !== 'ADMINISTRATOR') fail('Administrator access required.', 403)
    const item = state.items.find((entry) => entry.id === id)
    if (!item) fail('Menu item not found.', 404)
    item.available = Boolean(available)
    saveState(state)
    return delay(enrichItem(item, state.categories))
  },

  async deleteMenuItem(token, id) {
    await this.me(token)
    const state = loadState()
    const user = userFromToken(state, token)
    if (user.role !== 'ADMINISTRATOR') fail('Administrator access required.', 403)
    const exists = state.items.some((entry) => entry.id === id)
    if (!exists) fail('Menu item not found.', 404)
    state.items = state.items.filter((entry) => entry.id !== id)
    saveState(state)
    return delay({ ok: true })
  },

  async getCart(token) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, customerRoles, 'Only customers can use a cart.')
    return delay(presentCart(state, cartFor(state, user.id)))
  },

  async addToCart(token, menuItemId, quantity = 1) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, customerRoles, 'Sign in as a student, teacher, or visitor to order.')
    const item = state.items.find((entry) => entry.id === menuItemId)
    if (!item || !item.available) fail('That dish is not being served.', 409)
    const qty = Number(quantity)
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) fail('Choose a quantity from 1 to 10.')
    const cart = cartFor(state, user.id)
    const line = cart.lines.find((entry) => entry.menuItemId === menuItemId)
    const nextQty = (line?.quantity ?? 0) + qty
    if (nextQty > 10) fail('You can add up to 10 of one dish.')
    if (line) line.quantity = nextQty
    else cart.lines.push({ menuItemId, quantity: qty })
    saveState(state)
    return delay(presentCart(state, cart))
  },

  async updateCartLine(token, menuItemId, quantity) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, customerRoles, 'Only customers can use a cart.')
    const cart = cartFor(state, user.id)
    const line = cart.lines.find((entry) => entry.menuItemId === menuItemId)
    if (!line) fail('That dish is not in your cart.', 404)
    const qty = Number(quantity)
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) fail('Choose a quantity from 1 to 10.')
    line.quantity = qty
    saveState(state)
    return delay(presentCart(state, cart))
  },

  async removeCartLine(token, menuItemId) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, customerRoles, 'Only customers can use a cart.')
    const cart = cartFor(state, user.id)
    cart.lines = cart.lines.filter((entry) => entry.menuItemId !== menuItemId)
    saveState(state)
    return delay(presentCart(state, cart))
  },

  async placeOrder(token) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, customerRoles, 'Only customers can place an order.')
    const cart = cartFor(state, user.id)
    const view = presentCart(state, cart)
    if (view.lines.length === 0) fail('Your cart is empty.')
    if (view.blocked) fail('Remove sold-out dishes before placing the order.', 409)
    const order = {
      id: createId(),
      reference: `SC-${state.nextOrder}`,
      userId: user.id,
      status: 'PLACED',
      paymentStatus: 'PENDING',
      paymentMethod: null,
      items: view.lines.map((line) => ({
        menuItemId: line.menuItemId,
        name: line.name,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
      })),
      total: view.total,
      history: [{ status: 'PLACED', at: new Date().toISOString(), actor: user.fullName }],
      upiReference: '',
      cashCode: '',
      cashCodeExpiresAt: '',
      cashAttempts: 0,
      pickupCode: '',
      createdAt: new Date().toISOString(),
    }
    state.nextOrder += 1
    state.orders.push(order)
    cart.lines = []
    saveState(state)
    return delay(presentOrder(order, { includeCashCode: true }))
  },

  async listMyOrders(token) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, customerRoles, 'Orders belong to customer accounts.')
    const orders = state.orders
      .filter((order) => order.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((order) => presentOrder(order, { includeCashCode: true }))
    return delay(orders)
  },

  async getOrder(token, id) {
    const state = loadState()
    const user = userFromToken(state, token)
    const order = state.orders.find((entry) => entry.id === id)
    if (!order) fail('Order not found.', 404)
    if (customerRoles.has(user.role) && order.userId !== user.id) fail('Order not found.', 404)
    if (!customerRoles.has(user.role) && user.role !== 'STAFF' && user.role !== 'ADMINISTRATOR') {
      fail('Order not found.', 404)
    }
    return delay(presentOrder(order, { includeCashCode: order.userId === user.id }))
  },

  async payWithTestCard(token, id) {
    const state = loadState()
    const user = userFromToken(state, token)
    const order = ownedOpenOrder(state, user, id)
    if (order.paymentStatus === 'VERIFIED') return delay(presentOrder(order, { includeCashCode: true }))
    order.paymentMethod = 'RAZORPAY'
    order.paymentStatus = 'VERIFIED'
    pushHistory(order, 'QUEUED', 'Test payment')
    saveState(state)
    return delay(presentOrder(order, { includeCashCode: true }))
  },

  async submitUpi(token, id, reference) {
    const state = loadState()
    const user = userFromToken(state, token)
    const order = ownedOpenOrder(state, user, id)
    const normalized = reference?.trim()
    if (!normalized) fail('Enter the UPI reference from your payment app.')
    const reused = state.orders.some(
      (entry) => entry.id !== order.id && entry.upiReference.toLowerCase() === normalized.toLowerCase(),
    )
    if (reused) fail('That UPI reference is already used.', 409)
    order.paymentMethod = 'UPI'
    order.paymentStatus = 'PENDING'
    order.upiReference = normalized
    saveState(state)
    return delay(presentOrder(order, { includeCashCode: true }))
  },

  async issueCashCode(token, id) {
    const state = loadState()
    const user = userFromToken(state, token)
    const order = ownedOpenOrder(state, user, id)
    order.paymentMethod = 'CASH'
    order.paymentStatus = 'PENDING'
    order.cashCode = String(Math.floor(100000 + Math.random() * 900000))
    order.cashCodeExpiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()
    order.cashAttempts = 0
    saveState(state)
    return delay(presentOrder(order, { includeCashCode: true }))
  },

  async cancelOrder(token, id) {
    const state = loadState()
    const user = userFromToken(state, token)
    const order = state.orders.find((entry) => entry.id === id && entry.userId === user.id)
    if (!order) fail('Order not found.', 404)
    if (order.paymentStatus === 'VERIFIED' || order.status !== 'PLACED') {
      fail('This order can no longer be cancelled.', 409)
    }
    order.paymentStatus = 'FAILED'
    pushHistory(order, 'CANCELLED', user.fullName)
    saveState(state)
    return delay(presentOrder(order, { includeCashCode: true }))
  },

  async listKitchen(token) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, new Set(['STAFF']), 'Counter staff only.')
    const pendingPayments = state.orders
      .filter((order) => order.paymentStatus === 'PENDING' && order.status === 'PLACED' && order.paymentMethod)
      .map((order) => ({
        id: order.id,
        reference: order.reference,
        paymentMethod: order.paymentMethod,
        upiReference: order.upiReference,
        total: order.total,
        items: order.items,
      }))
    const queue = state.orders
      .filter((order) => order.paymentStatus === 'VERIFIED' && ['QUEUED', 'PREPARING', 'READY'].includes(order.status))
      .map((order) => presentOrder(order))
    return delay({ pendingPayments, queue })
  },

  async reviewUpi(token, id, approve) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, new Set(['STAFF']), 'Counter staff only.')
    const order = state.orders.find((entry) => entry.id === id)
    if (!order || order.paymentMethod !== 'UPI' || order.paymentStatus !== 'PENDING') {
      fail('This UPI payment is not waiting for review.', 409)
    }
    if (approve) {
      order.paymentStatus = 'VERIFIED'
      pushHistory(order, 'QUEUED', user.fullName)
    } else {
      order.upiReference = ''
      order.paymentMethod = null
    }
    saveState(state)
    return delay(presentOrder(order))
  },

  async confirmCash(token, reference, code) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, new Set(['STAFF']), 'Counter staff only.')
    const order = state.orders.find((entry) => entry.reference === reference?.trim().toUpperCase())
    if (!order || order.paymentMethod !== 'CASH' || order.paymentStatus === 'VERIFIED') {
      fail('No cash payment is waiting for that order.', 404)
    }
    if (order.cashAttempts >= 5 || new Date(order.cashCodeExpiresAt).getTime() < Date.now()) {
      fail('That cash code is expired. Ask the customer for a new one.', 409)
    }
    if (order.cashCode !== code?.trim()) {
      order.cashAttempts += 1
      saveState(state)
      fail('The cash code does not match this order.', 401)
    }
    order.cashCode = ''
    order.paymentStatus = 'VERIFIED'
    pushHistory(order, 'QUEUED', user.fullName)
    saveState(state)
    return delay(presentOrder(order))
  },

  async advanceKitchen(token, id) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, new Set(['STAFF']), 'Counter staff only.')
    const order = state.orders.find((entry) => entry.id === id)
    if (!order) fail('Order not found.', 404)
    assertKitchenEligible(order)
    if (order.status === 'QUEUED') pushHistory(order, 'PREPARING', user.fullName)
    else if (order.status === 'PREPARING') {
      order.pickupCode = String(Math.floor(1000 + Math.random() * 9000))
      pushHistory(order, 'READY', user.fullName)
    } else fail('This order cannot move forward from its current state.', 409)
    saveState(state)
    return delay(presentOrder(order))
  },

  async collectOrder(token, id, pickupCode) {
    const state = loadState()
    const user = userFromToken(state, token)
    requireRole(user, new Set(['STAFF']), 'Counter staff only.')
    const order = state.orders.find((entry) => entry.id === id)
    if (!order) fail('Order not found.', 404)
    assertKitchenEligible(order)
    if (order.status !== 'READY') fail('This order is not ready for pickup.', 409)
    if (order.pickupCode !== pickupCode?.trim()) fail('The pickup code does not match.', 401)
    pushHistory(order, 'COLLECTED', user.fullName)
    saveState(state)
    return delay(presentOrder(order))
  },
}

function ownedOpenOrder(state, user, id) {
  const order = state.orders.find((entry) => entry.id === id && entry.userId === user.id)
  if (!order) fail('Order not found.', 404)
  if (order.status !== 'PLACED' || order.paymentStatus === 'VERIFIED') {
    fail('This order is not waiting for payment.', 409)
  }
  return order
}
