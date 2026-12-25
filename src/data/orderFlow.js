import { orderStatuses } from './orders.js'

export const confirmerNext = {
  Nouvelle: ['Confirmée', 'Annulée'],
  Confirmée: ['Expédiée', 'Annulée'],
  Expédiée: ['Livrée'],
  Livrée: [],
  Annulée: [],
}

export function allowedStatuses(status, role) {
  if (role === 'admin') return orderStatuses.filter((item) => item !== status)
  return confirmerNext[status] || []
}

export function canSetStatus(from, to, role) {
  if (!from || !to || from === to) return false
  return allowedStatuses(from, role).includes(to)
}

export function makeEvent(session, action, extra = {}) {
  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    actorId: session?.id || 'shop',
    actorName: session?.name || 'Boutique',
    actorRole: session?.role || 'shop',
    action,
    ...extra,
  }
}

export function withHistory(order, event) {
  return {
    ...order,
    history: [...(order.history || []), event],
  }
}

export function stampNewOrder(order) {
  return {
    ...order,
    staffNotes: order.staffNotes || [],
    history: order.history?.length
      ? order.history
      : [makeEvent({ id: 'shop', name: 'Boutique', role: 'shop' }, 'created')],
  }
}
