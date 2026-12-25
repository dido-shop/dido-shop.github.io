import { useEffect, useState } from 'react'
import { defaultSettings } from './catalog.js'
import { apiConfigured, callApi } from '../lib/api.js'
import { readSession } from './staff.js'

const emptyStore = {
  products: [],
  catalogProducts: [],
  categories: [],
  settings: { ...defaultSettings },
  orders: [],
  staff: [],
  availableCount: 0,
  categoryCount: 0,
  catalogReady: false,
  loading: true,
  error: '',
}

function mapHome(payload) {
  const settings = {
    ...defaultSettings,
    homePrice: payload.delivery_prices?.home ?? defaultSettings.homePrice,
    deskPrice: payload.delivery_prices?.desk ?? defaultSettings.deskPrice,
    hours: payload.hours || defaultSettings.hours,
    heroKicker: payload.hero_section?.kicker || defaultSettings.heroKicker,
    heroTitle: payload.hero_section?.title || defaultSettings.heroTitle,
    heroSeason: payload.hero_section?.season || defaultSettings.heroSeason,
    heroText: payload.hero_section?.text || defaultSettings.heroText,
    shopOpen: payload.shop_open !== false,
  }
  const products = payload.products?.products || []
  return {
    products,
    catalogProducts: products,
    categories: payload.categories?.categories || [],
    settings,
    orders: [],
    staff: [],
    availableCount: payload.products?.Item_count || 0,
    categoryCount: payload.categories?.Item_count || 0,
    catalogReady: false,
    loading: false,
    error: '',
  }
}

function mapCatalog(payload) {
  const products = payload.products || []
  const categories = payload.categories?.categories || payload.categories || []
  return {
    products,
    catalogProducts: products,
    categories,
    settings: payload.settings || { ...defaultSettings },
    orders: [],
    staff: [],
    availableCount: payload.Item_count || products.length,
    categoryCount: payload.categories?.Item_count || categories.length,
    catalogReady: true,
    loading: false,
    error: '',
  }
}

function readSettings(payload) {
  if (payload?.settings && typeof payload.settings === 'object') return payload.settings
  if (payload && typeof payload === 'object' && 'homePrice' in payload) return payload
  return { ...defaultSettings }
}

function rememberShopCatalog(mapped) {
  if (!shopCache || shopCache.loading) return
  shopCache = {
    ...shopCache,
    catalogProducts: mapped.products,
    categories: mapped.categories.length ? mapped.categories : shopCache.categories,
    settings: mapped.settings || shopCache.settings,
    availableCount: mapped.availableCount,
    categoryCount: mapped.categoryCount || shopCache.categoryCount,
    catalogReady: true,
    loading: false,
    error: '',
  }
  emitStore()
}

export async function loadShopCatalog() {
  if (!apiConfigured()) {
    return { ok: false, message: 'Backend is not configured', products: [], categories: [], settings: { ...defaultSettings } }
  }
  const result = await callApi('shop.catalog')
  if (!result.ok) {
    return { ok: false, message: result.message, products: [], categories: [], settings: { ...defaultSettings } }
  }
  const mapped = mapCatalog(result.payload)
  rememberShopCatalog(mapped)
  return { ok: true, message: '', ...mapped }
}

export async function loadShopStore(path = '/') {
  if (!apiConfigured()) {
    return { ...emptyStore, loading: false, error: 'Backend is not configured' }
  }
  if (path === '/' || path === '') {
    const result = await callApi('shop.home')
    if (!result.ok) return { ...emptyStore, loading: false, error: result.message }
    return mapHome(result.payload)
  }

  const catalog = await loadShopCatalog()
  if (!catalog.ok) return { ...emptyStore, loading: false, error: catalog.message }

  if (path.startsWith('/produit/')) {
    const productId = path.split('/')[2]
    const known = catalog.products.some((product) => product.id === productId)
    if (productId && !known) {
      const productResult = await callApi('shop.product', { id: productId })
      if (productResult.ok && productResult.payload?.product) {
        const products = [...catalog.products, productResult.payload.product]
        return { ...catalog, products, catalogProducts: products, loading: false, error: '' }
      }
    }
  }

  return { ...catalog, loading: false, error: '' }
}

export async function loadAdminStore(session = readSession()) {
  if (!apiConfigured()) {
    return { ...emptyStore, loading: false, error: 'Backend is not configured' }
  }
  if (!session?.token) {
    return { ...emptyStore, loading: false }
  }

  const ordersResult = await callApi('admin.orders.list')
  if (!ordersResult.ok) return { ...emptyStore, loading: false, error: ordersResult.message }

  if (session.role === 'confirmer') {
    const [productsResult, catalog] = await Promise.all([callApi('admin.products.list'), loadShopCatalog()])
    if (!productsResult.ok) return { ...emptyStore, loading: false, error: productsResult.message }
    const products = productsResult.payload.products || []
    return {
      ...emptyStore,
      products,
      catalogProducts: products,
      categories: catalog.ok ? catalog.categories : [],
      settings: catalog.ok ? catalog.settings : { ...defaultSettings },
      orders: ordersResult.payload.orders || [],
      catalogReady: true,
      loading: false,
      error: '',
    }
  }

  const [productsResult, categoriesResult, settingsResult, staffResult] = await Promise.all([
    callApi('admin.products.list'),
    callApi('admin.categories.list'),
    callApi('admin.settings.get'),
    callApi('admin.staff.list'),
  ])
  const failed = [productsResult, categoriesResult, settingsResult, staffResult].find((item) => !item.ok)
  if (failed) return { ...emptyStore, loading: false, error: failed.message }

  const products = productsResult.payload.products || []
  const categories = categoriesResult.payload.categories || []
  return {
    products,
    catalogProducts: products,
    categories,
    settings: readSettings(settingsResult.payload),
    orders: ordersResult.payload.orders || [],
    staff: staffResult.payload.staff || [],
    availableCount: products.filter((product) => product.available !== false).length,
    categoryCount: categories.length,
    catalogReady: true,
    loading: false,
    error: '',
  }
}

function currentShopPath() {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  return raw.split('?')[0] || '/'
}

const storeListeners = new Set()
let shopCache = null
let adminCache = null

function emitStore() {
  storeListeners.forEach((listener) => listener())
}

function replaceOrder(orders, order) {
  if (!order?.id) return orders
  const index = orders.findIndex((item) => item.id === order.id)
  if (index === -1) return [order, ...orders]
  return orders.map((item) => (item.id === order.id ? { ...item, ...order } : item))
}

export function patchAdminStore(patch) {
  if (!adminCache) return
  adminCache = typeof patch === 'function' ? patch(adminCache) : { ...adminCache, ...patch }
  emitStore()
}

export function useStore(scope = 'shop') {
  const [store, setStore] = useState(() => {
    if (scope === 'admin' && adminCache) return adminCache
    if (scope === 'shop' && shopCache) return shopCache
    return emptyStore
  })

  useEffect(() => {
    let cancelled = false
    const sync = () => {
      if (cancelled) return
      if (scope === 'admin' && adminCache) setStore(adminCache)
      if (scope === 'shop' && shopCache) setStore(shopCache)
    }
    const refresh = async () => {
      if (scope === 'idle') {
        if (!cancelled) setStore({ ...emptyStore, loading: false })
        return
      }
      if (scope === 'admin') {
        if (adminCache && !adminCache.loading && !adminCache.error) {
          if (!cancelled) setStore(adminCache)
          return
        }
        const next = await loadAdminStore()
        adminCache = next
        if (!cancelled) setStore(next)
        return
      }
      if (shopCache && !shopCache.loading && !shopCache.error) {
        if (!cancelled) setStore(shopCache)
        return
      }
      const next = await loadShopStore(currentShopPath())
      shopCache = next
      if (!cancelled) setStore(next)
    }
    storeListeners.add(sync)
    refresh()
    window.addEventListener('dido-store', refresh)
    return () => {
      cancelled = true
      storeListeners.delete(sync)
      window.removeEventListener('dido-store', refresh)
    }
  }, [scope])

  return store
}

export function refreshStore() {
  shopCache = null
  adminCache = null
  window.dispatchEvent(new Event('dido-store'))
}

export async function createShopOrder(order) {
  return callApi('shop.order.create', {
    customer: order.customer,
    phone: order.phone,
    wilayaCode: order.wilayaCode,
    wilaya: order.wilaya,
    commune: order.commune,
    delivery: order.delivery,
    note: order.note,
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

function forgetShopCache() {
  shopCache = null
}

export async function saveProduct(product) {
  const result = await callApi('admin.product.save', { product })
  if (result.ok && result.payload?.product) {
    forgetShopCache()
    patchAdminStore((store) => {
      const saved = result.payload.product
      const exists = store.products.some((item) => item.id === saved.id)
      const products = exists
        ? store.products.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...store.products]
      return {
        ...store,
        products,
        catalogProducts: products,
        availableCount: products.filter((item) => item.available !== false).length,
      }
    })
  }
  return result
}

export async function deleteProduct(id) {
  const result = await callApi('admin.product.delete', { id })
  if (result.ok) {
    forgetShopCache()
    patchAdminStore((store) => {
      const products = store.products.filter((item) => item.id !== id)
      return {
        ...store,
        products,
        catalogProducts: products,
        availableCount: products.filter((item) => item.available !== false).length,
      }
    })
  }
  return result
}

export async function saveCategory(category) {
  const result = await callApi('admin.category.save', { category })
  if (result.ok && result.payload?.category) {
    patchAdminStore((store) => {
      const saved = result.payload.category
      const exists = store.categories.some((item) => item.id === saved.id)
      const categories = exists
        ? store.categories.map((item) => (item.id === saved.id ? saved : item))
        : [...store.categories, saved]
      return { ...store, categories, categoryCount: categories.length }
    })
  }
  return result
}

export async function deleteCategory(id) {
  const result = await callApi('admin.category.delete', { id })
  if (result.ok) {
    patchAdminStore((store) => {
      const categories = store.categories.filter((item) => item.id !== id)
      return { ...store, categories, categoryCount: categories.length }
    })
  }
  return result
}

export async function saveSettings(settings) {
  const result = await callApi('admin.settings.save', { settings })
  if (result.ok) {
    patchAdminStore({ settings: readSettings(result.payload) })
  }
  return result
}

export async function saveOrderStatus(id, status) {
  const result = await callApi('admin.order.status', { id, status })
  if (result.ok && result.payload?.order) {
    patchAdminStore((store) => ({ ...store, orders: replaceOrder(store.orders, result.payload.order) }))
  }
  return result
}

export async function saveOrderItems(id, items) {
  const result = await callApi('admin.order.items', { id, items })
  if (result.ok && result.payload?.order) {
    patchAdminStore((store) => ({ ...store, orders: replaceOrder(store.orders, result.payload.order) }))
  }
  return result
}

export async function deleteOrder(id) {
  const result = await callApi('admin.order.delete', { id })
  if (result.ok) {
    patchAdminStore((store) => ({ ...store, orders: store.orders.filter((order) => order.id !== id) }))
  }
  return result
}

export async function createOrderNote(orderId, text) {
  const result = await callApi('admin.note.create', { orderId, text })
  if (result.ok && result.payload?.order) {
    patchAdminStore((store) => ({ ...store, orders: replaceOrder(store.orders, result.payload.order) }))
  }
  return result
}

export async function setOrderNoteHandled(orderId, noteId, handled) {
  const result = await callApi('admin.note.handled', { orderId, noteId, handled })
  if (result.ok && result.payload?.order) {
    patchAdminStore((store) => ({ ...store, orders: replaceOrder(store.orders, result.payload.order) }))
  }
  return result
}

export async function deleteOrderNote(orderId, noteId) {
  const result = await callApi('admin.note.delete', { orderId, noteId })
  if (result.ok && result.payload?.order) {
    patchAdminStore((store) => ({ ...store, orders: replaceOrder(store.orders, result.payload.order) }))
  }
  return result
}

export async function saveStaffMember(staff) {
  const result = await callApi('admin.staff.save', { staff })
  if (result.ok && Array.isArray(result.payload?.staff)) {
    patchAdminStore({ staff: result.payload.staff })
  }
  return result
}

export async function deleteStaffMember(id) {
  const result = await callApi('admin.staff.save', { staff: { id, delete: true } })
  if (result.ok && Array.isArray(result.payload?.staff)) {
    patchAdminStore({ staff: result.payload.staff })
  }
  return result
}
