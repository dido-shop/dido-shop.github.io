import { isDeskDelivery } from './catalog.js'

const LEGACY_PARENT = {
  '59': '03',
  '60': '32',
  '61': '13',
  '62': '07',
  '63': '05',
  '64': '28',
  '65': '12',
  '66': '26',
  '67': '14',
  '68': '17',
  '69': '17',
}

const DELIVERY_PRICES = {
  '01': { home: 1100, desk: 600 },
  '02': { home: 700, desk: 400 },
  '03': { home: 900, desk: 500 },
  '04': { home: 800, desk: 400 },
  '05': { home: 900, desk: 400 },
  '06': { home: 600, desk: 400 },
  '07': { home: 900, desk: 500 },
  '08': { home: 1300, desk: 600 },
  '09': { home: 500, desk: 250 },
  '10': { home: 600, desk: 400 },
  '11': { home: 1300, desk: 800 },
  '12': { home: 900, desk: 400 },
  '13': { home: 800, desk: 400 },
  '14': { home: 700, desk: 400 },
  '15': { home: 600, desk: 400 },
  '16': { home: 500, desk: 350 },
  '17': { home: 900, desk: 500 },
  '18': { home: 700, desk: 400 },
  '19': { home: 700, desk: 400 },
  '20': { home: 800, desk: 400 },
  '21': { home: 700, desk: 400 },
  '22': { home: 700, desk: 400 },
  '23': { home: 700, desk: 400 },
  '24': { home: 800, desk: 400 },
  '25': { home: 700, desk: 400 },
  '26': { home: 600, desk: 400 },
  '27': { home: 700, desk: 400 },
  '28': { home: 800, desk: 500 },
  '29': { home: 700, desk: 400 },
  '30': { home: 1000, desk: 500 },
  '31': { home: 700, desk: 400 },
  '32': { home: 1000, desk: 500 },
  '33': { home: 1300, desk: 600 },
  '34': { home: 700, desk: 400 },
  '35': { home: 450, desk: 250 },
  '36': { home: 800, desk: 400 },
  '37': { home: 1300, desk: 600 },
  '38': { home: 700, desk: 400 },
  '39': { home: 1000, desk: 500 },
  '40': { home: 900, desk: 500 },
  '41': { home: 900, desk: 500 },
  '42': { home: 700, desk: 400 },
  '43': { home: 700, desk: 400 },
  '44': { home: 700, desk: 400 },
  '45': { home: 1000, desk: 500 },
  '46': { home: 800, desk: 400 },
  '47': { home: 1000, desk: 500 },
  '48': { home: 700, desk: 400 },
  '49': { home: 1200, desk: 600 },
  '51': { home: 900, desk: 500 },
  '52': { home: 1300, desk: 0 },
  '53': { home: 1300, desk: 600 },
  '55': { home: 900, desk: 0 },
  '57': { home: 900, desk: 0 },
  '58': { home: 1000, desk: 500 },
}

function padCode(value) {
  const raw = String(value || '').trim()
  if (!/^\d{1,2}$/.test(raw)) return raw
  return raw.padStart(2, '0')
}

export function priceWilayaCode(code) {
  const padded = padCode(code)
  return LEGACY_PARENT[padded] || padded
}

function unitPrice(value) {
  const price = Number(value)
  return Number.isFinite(price) && price > 0 ? price : null
}

export function wilayaDelivery(code) {
  if (!code) return { listed: false, home: null, desk: null }
  const prices = DELIVERY_PRICES[priceWilayaCode(code)]
  const home = unitPrice(prices?.home)
  const desk = unitPrice(prices?.desk)
  return {
    listed: home != null || desk != null,
    home,
    desk,
  }
}

export function wilayaDeliveryAvailable(code) {
  return wilayaDelivery(code).listed
}

export function deliveryUnitPrice(code, mode) {
  const prices = wilayaDelivery(code)
  return mode === 'desk' || isDeskDelivery(mode) ? prices.desk : prices.home
}

export function deliveryQuote(code, mode, packages) {
  const unit = deliveryUnitPrice(code, mode)
  if (unit == null) return null
  return unit * Math.max(1, Number(packages) || 1)
}

export function orderDeliveryPrice(order, packages = order?.packages) {
  return deliveryQuote(order?.wilayaCode, order?.delivery, packages)
}

export function orderDisplayTotal(order) {
  const subtotal = Number(order?.subtotal)
  const packages = Number(order?.packages)
  if (Number.isFinite(subtotal) && packages > 0 && order?.wilayaCode) {
    const deliveryPrice = orderDeliveryPrice(order, packages)
    return subtotal + (deliveryPrice || 0)
  }
  return Number(order?.total || 0)
}
