import { callApi } from '../lib/api.js'

export async function createShopOrder(order) {
  return callApi('shop.order.create', {
    customer: order.customer,
    phone: order.phone,
    wilayaCode: order.wilayaCode,
    wilaya: order.wilaya,
    commune: order.commune,
    delivery: order.delivery,
    note: order.note,
    consent: order.consent === true,
    website: order.website || '',
    startedAt: order.startedAt,
    items: (order.items || []).map((item) => ({
      productId: item.productId,
      colorId: item.colorId,
      size: item.size,
      qty: item.qty,
    })),
  })
}

export async function loadAdminOrder(id) {
  return callApi('admin.order.get', { id })
}

export async function saveProduct(product) {
  return callApi('admin.product.save', { product })
}

export async function deleteProduct(id) {
  return callApi('admin.product.delete', { id })
}

export async function moveProduct(id, direction) {
  return callApi('admin.product.move', { id, direction })
}

export async function saveCategory(category) {
  return callApi('admin.category.save', { category })
}

export async function deleteCategory(id) {
  return callApi('admin.category.delete', { id })
}

export async function moveCategory(id, direction) {
  return callApi('admin.category.move', { id, direction })
}

export async function saveSettings(settings) {
  return callApi('admin.settings.save', { settings })
}

export async function saveOrderStatus(id, status) {
  return callApi('admin.order.status', { id, status })
}

export async function saveOrderItems(id, items) {
  return callApi('admin.order.items', { id, items })
}

export async function deleteOrder(id) {
  return callApi('admin.order.delete', { id })
}

export async function createOrderNote(orderId, text) {
  return callApi('admin.note.create', { orderId, text })
}

export async function setOrderNoteHandled(orderId, noteId, handled) {
  return callApi('admin.note.handled', { orderId, noteId, handled })
}

export async function deleteOrderNote(orderId, noteId) {
  return callApi('admin.note.delete', { orderId, noteId })
}

export async function saveStaffMember(staff) {
  return callApi('admin.staff.save', { staff })
}

export async function deleteStaffMember(id) {
  return callApi('admin.staff.save', { staff: { id, delete: true } })
}
