const ROLE_LABELS = {
  STUDENT: 'Student',
  TEACHER: 'Teacher',
  GENERAL_CUSTOMER: 'Visitor',
  STAFF: 'Canteen staff',
  ADMINISTRATOR: 'Canteen manager',
}

export function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(price)
}

export function roleLabel(role) {
  return ROLE_LABELS[role] ?? role
}

const STATUS_LABELS = {
  PLACED: 'Waiting for payment',
  QUEUED: 'Paid, in the kitchen queue',
  PREPARING: 'Being prepared',
  READY: 'Ready for pickup',
  COLLECTED: 'Collected',
  CANCELLED: 'Cancelled',
}

export function statusLabel(status) {
  return STATUS_LABELS[status] ?? status
}

export const CUSTOMER_ROLES = ['STUDENT', 'TEACHER', 'GENERAL_CUSTOMER']
