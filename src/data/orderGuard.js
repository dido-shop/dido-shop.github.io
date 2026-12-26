export const MAX_LINE_QTY = 10
export const MAX_ORDER_PIECES = 24
export const MAX_NOTE = 400

export function cleanCustomerName(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isCustomerName(value) {
  const name = cleanCustomerName(value)
  if (name.length < 2 || name.length > 80) return false
  if (!/\p{L}/u.test(name)) return false
  if ((name.match(/\d/g) || []).length > 4) return false
  if (/(.)\1{5,}/u.test(name)) return false
  if (/https?:|www\./i.test(name)) return false
  return true
}
