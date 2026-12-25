import { CODES, fail, listPayload, ok } from './envelope.ts'
import {
  hashPassword,
  loginStaff,
  logoutStaff,
  sessionAction,
  type StaffSession,
} from './auth.ts'
import { deleteUnusedImagekitUrls } from './imagekit.ts'

type Json = Record<string, unknown>
type I18n = { fr: string; en: string; ar: string }
type Coeff = { num: number; den: number }

type SupabaseAdmin = {
  from: (table: string) => any
  rpc: (fn: string, args?: Record<string, unknown>) => any
}

type CategoryRow = {
  id: string
  name: unknown
  detail: unknown
  image: string
  sort_order: number
}

type ColorRow = {
  product_id: string
  id: string
  name: unknown
  hex: string
  image: string
  focus: string
  sort_order: number
}

type ProductRow = {
  id: string
  category_id: string
  name: unknown
  blurb: unknown
  description: unknown
  material: unknown
  cut: unknown
  care: unknown
  price: number
  flags: string[] | null
  available: boolean
  package_num: number
  package_den: number
  main_color_id: string | null
  sizes: string[] | null
  sort_order: number
}

type SettingsRow = {
  id: number
  home_price: number
  desk_price: number
  hours: unknown
  hero_kicker: unknown
  hero_title: unknown
  hero_season: unknown
  hero_text: unknown
  shop_open: boolean
}

type StaffRow = {
  id: string
  name: string
  username: string
  role: string
  active: boolean
}

type OrderRow = {
  id: string
  customer: string
  phone: string
  wilaya_code: string | null
  wilaya: string
  commune: string
  delivery: string
  note: string
  status: string
  subtotal: number
  packages: number
  delivery_price: number
  total: number
  created_at: string
}

type OrderItemRow = {
  id: number
  order_id: string
  product_id: string | null
  color_id: string | null
  name: unknown
  size: string
  color: unknown
  qty: number
  price: number
  sort_order: number
}

type NoteRow = {
  id: string
  order_id: string
  text: string
  handled: boolean
  author_id: string | null
  author_name: string | null
  author_role: string | null
  created_at: string
}

type HistoryRow = {
  id: string
  order_id: string
  at: string
  actor_id: string | null
  actor_name: string | null
  actor_role: string | null
  action: string
  extra: unknown
}

type AdminProduct = {
  id: string
  name: I18n
  blurb: I18n
  description: I18n
  price: number
  flags: string[]
  badge: string
  category: string
  isNew: boolean
  available: boolean
  packageCoeff: Coeff
  mainColorId: string
  material: I18n
  cut: I18n
  care: I18n
  sizes: string[]
  colors: Array<{ id: string; name: I18n; hex: string; image: string; focus: string }>
}

type AdminCategory = {
  id: string
  name: I18n
  detail: I18n
  image: string
}

type AdminSettings = {
  homePrice: number
  deskPrice: number
  hours: I18n
  heroKicker: I18n
  heroTitle: I18n
  heroSeason: I18n
  heroText: I18n
  shopOpen: boolean
}

type AdminStaff = {
  id: string
  name: string
  username: string
  role: string
  active: boolean
}

const ORDER_STATUSES = ['Nouvelle', 'Confirmée', 'Expédiée', 'Livrée', 'Annulée']
const CONFIRMER_NEXT: Record<string, string[]> = {
  Nouvelle: ['Confirmée', 'Annulée'],
  Confirmée: ['Expédiée', 'Annulée'],
  Expédiée: ['Livrée'],
  Livrée: [],
  Annulée: [],
}
const CONFIRMER_ACTIONS = new Set([
  'admin.orders.list',
  'admin.order.get',
  'admin.order.status',
  'admin.order.items',
  'admin.products.list',
  'admin.notes.list',
  'admin.note.create',
  'admin.note.handled',
])
const STAFF_ACTIONS = new Set(['staff.login', 'staff.logout', 'staff.session'])

export async function handleAdmin(
  action: string,
  body: Json,
  supabaseAdmin: SupabaseAdmin,
  session: StaffSession | null,
) {
  try {
    if (action === 'staff.login') return await loginStaff(body || {}, supabaseAdmin)
    if (action === 'staff.logout') {
      return await logoutStaff(String(body?.token || body?.sessionToken || ''), supabaseAdmin, session)
    }
    if (action === 'staff.session') return await sessionAction(session)

    if (!session) return fail(CODES.unauthorized, 'Unauthorized', 401)
    if (session.role !== 'admin' && session.role !== 'confirmer') {
      return fail(CODES.forbidden, 'Forbidden', 403)
    }
    if (session.role === 'confirmer' && !CONFIRMER_ACTIONS.has(action) && !STAFF_ACTIONS.has(action)) {
      return fail(CODES.forbidden, 'Forbidden', 403)
    }

    switch (action) {
      case 'admin.dashboard':
        return await adminDashboard(supabaseAdmin)
      case 'admin.orders.list':
        return await adminOrdersList(supabaseAdmin)
      case 'admin.order.get':
        return await adminOrderGet(body, supabaseAdmin)
      case 'admin.order.status':
        return await adminOrderStatus(body, supabaseAdmin, session)
      case 'admin.order.items':
        return await adminOrderItems(body, supabaseAdmin, session)
      case 'admin.order.delete':
        return await adminOrderDelete(body, supabaseAdmin)
      case 'admin.notes.list':
        return await adminNotesList(supabaseAdmin)
      case 'admin.note.create':
        return await adminNoteCreate(body, supabaseAdmin, session)
      case 'admin.note.handled':
        return await adminNoteHandled(body, supabaseAdmin)
      case 'admin.note.delete':
        return await adminNoteDelete(body, supabaseAdmin, session)
      case 'admin.products.list':
        return await adminProductsList(supabaseAdmin)
      case 'admin.product.save':
        return await adminProductSave(body, supabaseAdmin)
      case 'admin.product.delete':
        return await adminProductDelete(body, supabaseAdmin)
      case 'admin.categories.list':
        return await adminCategoriesList(supabaseAdmin)
      case 'admin.category.save':
        return await adminCategorySave(body, supabaseAdmin)
      case 'admin.category.delete':
        return await adminCategoryDelete(body, supabaseAdmin)
      case 'admin.settings.get':
        return await adminSettingsGet(supabaseAdmin)
      case 'admin.settings.save':
        return await adminSettingsSave(body, supabaseAdmin)
      case 'admin.staff.list':
        return await adminStaffList(supabaseAdmin)
      case 'admin.staff.save':
        return await adminStaffSave(body, supabaseAdmin)
      case 'admin.usage':
        return await adminUsage(supabaseAdmin)
      default:
        return fail(CODES.validation, 'Unknown action', 400)
    }
  } catch {
    return fail(CODES.server, 'Server error', 500)
  }
}

function utcDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

async function readImagekitUsage() {
  const privateKey = Deno.env.get('IMAGEKIT_PRIVATE_KEY')
  if (!privateKey) return { ok: false }

  const now = new Date()
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
  const url = `https://api.imagekit.io/v1/accounts/usage?startDate=${utcDate(start)}&endDate=${utcDate(end)}`

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Basic ${btoa(`${privateKey}:`)}`,
        Accept: 'application/json',
      },
    })
    if (!response.ok) return { ok: false }
    const data = await response.json()
    return {
      ok: true,
      bandwidthBytes: Number(data?.bandwidthBytes || 0),
      storageBytes: Number(data?.mediaLibraryStorageBytes || 0),
      periodStart: utcDate(start),
      periodEnd: utcDate(end),
      bandwidthLimitBytes: 20 * 1024 * 1024 * 1024,
      storageLimitBytes: 3 * 1024 * 1024 * 1024,
    }
  } catch {
    return { ok: false }
  }
}

async function adminUsage(supabaseAdmin: SupabaseAdmin) {
  const [{ data, error }, imagekit] = await Promise.all([
    supabaseAdmin.rpc('admin_usage_stats'),
    readImagekitUsage(),
  ])
  if (error) return fail(CODES.server, error.message || 'Could not read usage', 500)
  const stats = data && typeof data === 'object' ? (data as Json) : {}
  return ok({
    databaseBytes: Number(stats.database_bytes || 0),
    storageBytes: Number(stats.storage_bytes || 0),
    databaseLimitBytes: 500 * 1024 * 1024,
    storageLimitBytes: 1024 * 1024 * 1024,
    egressLimitBytes: 5 * 1024 * 1024 * 1024,
    cachedEgressLimitBytes: 5 * 1024 * 1024 * 1024,
    functionInvocationsLimit: 500000,
    imagekit,
  })
}

async function adminDashboard(supabaseAdmin: SupabaseAdmin) {
  const [orders, products, categories] = await Promise.all([
    loadOrders(supabaseAdmin),
    loadProducts(supabaseAdmin),
    loadCategories(supabaseAdmin),
  ])
  const activeOrders = orders.filter((order) => order.status !== 'Annulée')
  const revenue = activeOrders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const delivered = orders.filter((order) => order.status === 'Livrée').length
  const home = orders.filter((order) => !isDeskDelivery(order.delivery)).length
  const desk = orders.filter((order) => isDeskDelivery(order.delivery)).length
  const wilayaCounts: Record<string, number> = {}
  orders.forEach((order) => {
    const label = order.wilaya || order.wilayaCode || ''
    if (!label) return
    wilayaCounts[label] = (wilayaCounts[label] || 0) + 1
  })
  const topWilayas = Object.entries(wilayaCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, value]) => ({ label, value }))
  const unavailableProducts = products.filter((product) => product.available === false)

  return ok({
    revenue,
    orders: orders.length,
    fresh: orders.filter((order) => order.status === 'Nouvelle').length,
    delivered,
    average: activeOrders.length ? Math.round(revenue / activeOrders.length) : 0,
    products: products.length,
    unavailable: unavailableProducts.length,
    categories: categories.length,
    home,
    desk,
    statuses: ORDER_STATUSES.map((status) => ({
      status,
      label: status,
      value: orders.filter((order) => order.status === status).length,
    })),
    topWilayas,
    latestOrders: orders.slice(0, 6),
    unavailableProducts,
  })
}

async function adminOrdersList(supabaseAdmin: SupabaseAdmin) {
  const orders = await loadOrders(supabaseAdmin)
  return ok(listPayload('orders', orders))
}

async function adminOrderGet(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? '').trim()
  if (!id) return fail(CODES.validation, 'Order id is required', 400)
  const order = await loadOrder(supabaseAdmin, id)
  if (!order) return fail(CODES.notFound, 'Order not found', 404)
  return ok({ order })
}

async function adminOrderStatus(body: Json, supabaseAdmin: SupabaseAdmin, session: StaffSession) {
  const id = String(body.id ?? '').trim()
  const status = String(body.status ?? '').trim()
  if (!id || !status) return fail(CODES.validation, 'Order id and status are required', 400)
  if (!ORDER_STATUSES.includes(status)) return fail(CODES.validation, 'Invalid status', 400)

  const current = await loadOrder(supabaseAdmin, id)
  if (!current) return fail(CODES.notFound, 'Order not found', 404)
  if (current.status === status) return ok({ order: current })
  if (!canSetStatus(current.status, status, session.role)) {
    return fail(CODES.forbidden, 'Status change is not allowed', 403)
  }

  const { error } = await supabaseAdmin.from('orders').update({ status }).eq('id', id)
  if (error) return fail(CODES.server, error.message || 'Could not update status', 500)

  await insertHistory(supabaseAdmin, id, session, 'status', { from: current.status, to: status })
  const order = await loadOrder(supabaseAdmin, id)
  return ok({ order })
}

async function adminOrderItems(body: Json, supabaseAdmin: SupabaseAdmin, session: StaffSession) {
  const id = String(body.id ?? '').trim()
  const items = Array.isArray(body.items) ? body.items : null
  if (!id) return fail(CODES.validation, 'Order id is required', 400)
  if (!items || items.length === 0) return fail(CODES.validation, 'Order needs at least one item', 400)

  const current = await loadOrder(supabaseAdmin, id)
  if (!current) return fail(CODES.notFound, 'Order not found', 404)

  const [products, settings] = await Promise.all([loadProducts(supabaseAdmin), loadSettings(supabaseAdmin)])
  if (!settings) return fail(CODES.server, 'Settings are missing', 500)

  const nextItems = []
  for (const raw of items) {
    const item = raw && typeof raw === 'object' ? (raw as Json) : {}
    const qty = Number(item.qty)
    if (!Number.isFinite(qty) || qty <= 0) return fail(CODES.validation, 'Each item needs a quantity', 400)
    const product = findProduct(products, item)
    const color = findColor(product, item)
    const name = product?.name || asI18n(item.name)
    if (!i18nFilled(name) && !product) return fail(CODES.validation, 'Each item needs a product', 400)
    nextItems.push({
      productId: product?.id || String(item.productId || ''),
      colorId: color?.id || String(item.colorId || ''),
      name,
      size: String(item.size || product?.sizes?.[0] || 'M'),
      color: color?.name || asI18n(item.color),
      qty,
      price: product ? Number(product.price) : Number(item.price || 0),
      packageCoeff: product?.packageCoeff || { num: 1, den: 1 },
    })
  }

  const subtotal = nextItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0)
  const packages = packageCount(nextItems)
  const unit = isDeskDelivery(current.delivery) ? settings.deskPrice : settings.homePrice
  const deliveryPrice = packages * unit
  const total = subtotal + deliveryPrice

  const { error: deleteError } = await supabaseAdmin.from('order_items').delete().eq('order_id', id)
  if (deleteError) return fail(CODES.server, deleteError.message || 'Could not update items', 500)

  const { error: insertError } = await supabaseAdmin.from('order_items').insert(
    nextItems.map((item, index) => ({
      order_id: id,
      product_id: item.productId || null,
      color_id: item.colorId || null,
      name: item.name,
      size: item.size,
      color: item.color,
      qty: item.qty,
      price: item.price,
      sort_order: index,
    })),
  )
  if (insertError) return fail(CODES.server, insertError.message || 'Could not save items', 500)

  const { error: orderError } = await supabaseAdmin
    .from('orders')
    .update({
      subtotal,
      packages,
      delivery_price: deliveryPrice,
      total,
    })
    .eq('id', id)
  if (orderError) return fail(CODES.server, orderError.message || 'Could not update order totals', 500)

  await insertHistory(supabaseAdmin, id, session, 'items', {})
  const order = await loadOrder(supabaseAdmin, id)
  return ok({ order })
}

async function adminOrderDelete(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? '').trim()
  if (!id) return fail(CODES.validation, 'Order id is required', 400)
  const current = await loadOrder(supabaseAdmin, id)
  if (!current) return fail(CODES.notFound, 'Order not found', 404)
  const { error } = await supabaseAdmin.from('orders').delete().eq('id', id)
  if (error) return fail(CODES.server, error.message || 'Could not delete order', 500)
  return ok({ id })
}

async function adminNotesList(supabaseAdmin: SupabaseAdmin) {
  const orders = await loadOrders(supabaseAdmin)
  const notes = orders
    .flatMap((order) =>
      (order.staffNotes || []).map((note) => ({
        ...note,
        orderId: order.id,
        customer: order.customer,
      })),
    )
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  return ok(listPayload('notes', notes))
}

async function adminNoteCreate(body: Json, supabaseAdmin: SupabaseAdmin, session: StaffSession) {
  const orderId = String(body.orderId ?? body.id ?? '').trim()
  const text = String(body.text ?? '').trim()
  if (!orderId || !text) return fail(CODES.validation, 'Order id and note text are required', 400)
  const current = await loadOrder(supabaseAdmin, orderId)
  if (!current) return fail(CODES.notFound, 'Order not found', 404)

  const note = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    order_id: orderId,
    text,
    handled: false,
    author_id: session.id,
    author_name: session.name,
    author_role: session.role,
    created_at: new Date().toISOString(),
  }
  const { error } = await supabaseAdmin.from('order_notes').insert(note)
  if (error) return fail(CODES.server, error.message || 'Could not save note', 500)
  await insertHistory(supabaseAdmin, orderId, session, 'note', { text })
  const order = await loadOrder(supabaseAdmin, orderId)
  return ok({ note: mapNote(note as NoteRow), order })
}

async function adminNoteHandled(body: Json, supabaseAdmin: SupabaseAdmin) {
  const orderId = String(body.orderId ?? '').trim()
  const noteId = String(body.noteId ?? body.id ?? '').trim()
  if (!orderId || !noteId) return fail(CODES.validation, 'Order id and note id are required', 400)
  if (typeof body.handled !== 'boolean') return fail(CODES.validation, 'handled must be true or false', 400)

  const { data, error: readError } = await supabaseAdmin
    .from('order_notes')
    .select('*')
    .eq('id', noteId)
    .eq('order_id', orderId)
    .maybeSingle()
  if (readError) return fail(CODES.server, readError.message || 'Could not read note', 500)
  if (!data) return fail(CODES.notFound, 'Note not found', 404)

  const { error } = await supabaseAdmin.from('order_notes').update({ handled: body.handled }).eq('id', noteId)
  if (error) return fail(CODES.server, error.message || 'Could not update note', 500)
  const order = await loadOrder(supabaseAdmin, orderId)
  return ok({ note: mapNote({ ...(data as NoteRow), handled: body.handled }), order })
}

async function adminNoteDelete(body: Json, supabaseAdmin: SupabaseAdmin, session: StaffSession) {
  if (session.role !== 'admin') return fail(CODES.forbidden, 'Forbidden', 403)
  const orderId = String(body.orderId ?? '').trim()
  const noteId = String(body.noteId ?? body.id ?? '').trim()
  if (!orderId || !noteId) return fail(CODES.validation, 'Order id and note id are required', 400)

  const { data, error: readError } = await supabaseAdmin
    .from('order_notes')
    .select('id')
    .eq('id', noteId)
    .eq('order_id', orderId)
    .maybeSingle()
  if (readError) return fail(CODES.server, readError.message || 'Could not read note', 500)
  if (!data) return fail(CODES.notFound, 'Note not found', 404)

  const { error } = await supabaseAdmin.from('order_notes').delete().eq('id', noteId).eq('order_id', orderId)
  if (error) return fail(CODES.server, error.message || 'Could not delete note', 500)
  const order = await loadOrder(supabaseAdmin, orderId)
  return ok({ id: noteId, order })
}

async function adminProductsList(supabaseAdmin: SupabaseAdmin) {
  const products = await loadProducts(supabaseAdmin)
  return ok(listPayload('products', products))
}

async function adminProductSave(body: Json, supabaseAdmin: SupabaseAdmin) {
  const input = asRecord(body.product) || body
  const name = trimI18n(input.name)
  const price = Number(String(input.price ?? '').toString().replace(/\s/g, ''))
  const sizes = Array.isArray(input.sizes) ? input.sizes.map((size) => String(size)).filter(Boolean) : []
  const colorsInput = Array.isArray(input.colors) ? input.colors : []
  if (!i18nFilled(name) || !Number.isFinite(price) || price < 0 || sizes.length === 0 || colorsInput.length === 0) {
    return fail(CODES.validation, 'Product name, price, sizes and colors are required', 400)
  }
  if (!i18nFilled(input.blurb) || !i18nFilled(input.description) || !optionalI18nOk(input.material) || !optionalI18nOk(input.cut) || !optionalI18nOk(input.care)) {
    return fail(CODES.validation, 'Product texts must be filled in French, English and Arabic', 400)
  }

  const colors = []
  for (const raw of colorsInput) {
    const color = asRecord(raw) || {}
    const colorName = trimI18n(color.name)
    const hex = String(color.hex || '')
    const image = String(color.image || '')
    if (!i18nFilled(colorName) || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex) || !image) {
      return fail(CODES.validation, 'Each color needs a name, hex and image', 400)
    }
    colors.push({
      id: String(color.id || slugify(colorName)),
      name: colorName,
      hex,
      image,
      focus: String(color.focus || 'center'),
    })
  }

  const categories = await loadCategories(supabaseAdmin)
  const assignable = categories.filter((category) => category.id !== 'nouveautes')
  let category = String(input.category || input.category_id || '')
  if (!category || category === 'nouveautes') category = assignable[0]?.id || ''
  if (!categories.some((item) => item.id === category)) {
    return fail(CODES.validation, 'Product category is required', 400)
  }

  const id = String(input.id || slugify(name)).trim()
  if (!id) return fail(CODES.validation, 'Product id is required', 400)

  const existing = await loadProduct(supabaseAdmin, id)
  const flags = Array.isArray(input.flags) ? input.flags.map((flag) => String(flag)).filter(Boolean) : []
  const coeff = normalizeCoeff(input.packageCoeff || { num: input.package_num, den: input.package_den })
  const mainColorId = colors.some((color) => color.id === input.mainColorId) ? String(input.mainColorId) : colors[0].id
  const row = {
    id,
    category_id: category,
    name,
    blurb: trimI18n(input.blurb),
    description: trimI18n(input.description),
    material: trimI18n(input.material),
    cut: trimI18n(input.cut),
    care: trimI18n(input.care),
    price: Math.round(price),
    flags,
    available: input.available !== false,
    package_num: coeff.num,
    package_den: coeff.den,
    main_color_id: mainColorId,
    sizes,
    sort_order: existing ? undefined : await nextSortOrder(supabaseAdmin, 'products', true),
  }

  if (existing) {
    const { sort_order: _sort, ...update } = row
    const { error } = await supabaseAdmin.from('products').update(update).eq('id', id)
    if (error) return fail(CODES.server, error.message || 'Could not save product', 500)
  } else {
    const { error } = await supabaseAdmin.from('products').insert(row)
    if (error) {
      if (isUniqueViolation(error)) return fail(CODES.conflict, 'Product id already exists', 409)
      return fail(CODES.server, error.message || 'Could not save product', 500)
    }
  }

  const { error: upsertColorsError } = await supabaseAdmin.from('product_colors').upsert(
    colors.map((color, index) => ({
      product_id: id,
      id: color.id,
      name: color.name,
      hex: color.hex,
      image: color.image,
      focus: color.focus,
      sort_order: index,
    })),
    { onConflict: 'product_id,id' },
  )
  if (upsertColorsError) return fail(CODES.server, upsertColorsError.message || 'Could not save colors', 500)

  const keepIds = colors.map((color) => color.id)
  const { data: existingColors, error: readColorsError } = await supabaseAdmin
    .from('product_colors')
    .select('id')
    .eq('product_id', id)
  if (readColorsError) return fail(CODES.server, readColorsError.message || 'Could not save colors', 500)
  const removedIds = ((existingColors || []) as Array<{ id: string }>)
    .map((color) => color.id)
    .filter((colorId) => !keepIds.includes(colorId))
  if (removedIds.length) {
    const { error: deleteColorsError } = await supabaseAdmin
      .from('product_colors')
      .delete()
      .eq('product_id', id)
      .in('id', removedIds)
    if (deleteColorsError) return fail(CODES.server, deleteColorsError.message || 'Could not save colors', 500)
  }

  const product = await loadProduct(supabaseAdmin, id)
  const previousUrls = (existing?.colors || []).map((color) => color.image)
  const nextUrls = new Set(colors.map((color) => String(color.image || '').split('?')[0]))
  const staleUrls = previousUrls.filter((url) => !nextUrls.has(String(url || '').split('?')[0]))
  if (staleUrls.length) {
    const referenced = await referencedProductImages(supabaseAdmin)
    await deleteUnusedImagekitUrls(staleUrls, referenced)
  }
  return ok({ product })
}

async function adminProductDelete(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? '').trim()
  if (!id) return fail(CODES.validation, 'Product id is required', 400)
  const existing = await loadProduct(supabaseAdmin, id)
  if (!existing) return fail(CODES.notFound, 'Product not found', 404)
  const imageUrls = (existing.colors || []).map((color) => color.image)
  const { error } = await supabaseAdmin.from('products').delete().eq('id', id)
  if (error) return fail(CODES.server, error.message || 'Could not delete product', 500)
  if (imageUrls.length) {
    const referenced = await referencedProductImages(supabaseAdmin)
    await deleteUnusedImagekitUrls(imageUrls, referenced)
  }
  return ok({ id })
}

async function referencedProductImages(supabaseAdmin: SupabaseAdmin) {
  const { data, error } = await supabaseAdmin.from('product_colors').select('image')
  if (error) return new Set<string>()
  return new Set(
    ((data || []) as Array<{ image?: string }>)
      .map((row) => String(row.image || '').split('?')[0])
      .filter(Boolean),
  )
}

async function adminCategoriesList(supabaseAdmin: SupabaseAdmin) {
  const categories = await loadCategories(supabaseAdmin)
  return ok(listPayload('categories', categories))
}

async function adminCategorySave(body: Json, supabaseAdmin: SupabaseAdmin) {
  const input = asRecord(body.category) || body
  const name = trimI18n(input.name)
  const detail = trimI18n(input.detail)
  const image = String(input.image || '').trim()
  if (!i18nFilled(name) || !i18nFilled(detail)) {
    return fail(CODES.validation, 'Category name and detail are required', 400)
  }
  if (!image) return fail(CODES.validation, 'Category image is required', 400)

  const id = String(input.id || slugify(name)).trim()
  if (!id) return fail(CODES.validation, 'Category id is required', 400)
  const existing = (await loadCategories(supabaseAdmin)).find((category) => category.id === id)
  const row = {
    id,
    name,
    detail,
    image,
    sort_order: existing ? undefined : await nextSortOrder(supabaseAdmin, 'categories', false),
  }

  if (existing) {
    const { error } = await supabaseAdmin.from('categories').update({ name, detail, image }).eq('id', id)
    if (error) return fail(CODES.server, error.message || 'Could not save category', 500)
  } else {
    const { error } = await supabaseAdmin.from('categories').insert(row)
    if (error) {
      if (isUniqueViolation(error)) return fail(CODES.conflict, 'Category id already exists', 409)
      return fail(CODES.server, error.message || 'Could not save category', 500)
    }
  }

  const category = (await loadCategories(supabaseAdmin)).find((item) => item.id === id)
  return ok({ category })
}

async function adminCategoryDelete(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? '').trim()
  if (!id) return fail(CODES.validation, 'Category id is required', 400)
  const existing = (await loadCategories(supabaseAdmin)).find((category) => category.id === id)
  if (!existing) return fail(CODES.notFound, 'Category not found', 404)

  const { data, error: countError } = await supabaseAdmin.from('products').select('id').eq('category_id', id)
  if (countError) return fail(CODES.server, countError.message || 'Could not check category products', 500)
  if ((data || []).length > 0) {
    return fail(CODES.conflict, 'Category still has products', 409)
  }

  const { error } = await supabaseAdmin.from('categories').delete().eq('id', id)
  if (error) return fail(CODES.server, error.message || 'Could not delete category', 500)
  return ok({ id })
}

async function adminSettingsGet(supabaseAdmin: SupabaseAdmin) {
  const settings = await loadSettings(supabaseAdmin)
  if (!settings) return fail(CODES.notFound, 'Settings not found', 404)
  return ok({ settings })
}

async function adminSettingsSave(body: Json, supabaseAdmin: SupabaseAdmin) {
  const input = asRecord(body.settings) || body
  const hours = trimI18n(input.hours)
  const heroKicker = trimI18n(input.heroKicker ?? input.hero_kicker)
  const heroTitle = trimI18n(input.heroTitle ?? input.hero_title)
  const heroSeason = trimI18n(input.heroSeason ?? input.hero_season)
  const heroText = trimI18n(input.heroText ?? input.hero_text)
  if (![hours, heroKicker, heroTitle, heroSeason, heroText].every(i18nFilled)) {
    return fail(CODES.validation, 'Settings texts must be filled in French, English and Arabic', 400)
  }

  const homePrice = Number(input.homePrice ?? input.home_price)
  const deskPrice = Number(input.deskPrice ?? input.desk_price)
  const row = {
    id: 1,
    home_price: Number.isFinite(homePrice) ? Math.max(0, Math.round(homePrice)) : 0,
    desk_price: Number.isFinite(deskPrice) ? Math.max(0, Math.round(deskPrice)) : 0,
    hours,
    hero_kicker: heroKicker,
    hero_title: heroTitle,
    hero_season: heroSeason,
    hero_text: heroText,
    shop_open: input.shopOpen !== false && input.shop_open !== false,
  }

  const { error } = await supabaseAdmin.from('settings').upsert(row)
  if (error) return fail(CODES.server, error.message || 'Could not save settings', 500)
  const settings = await loadSettings(supabaseAdmin)
  return ok({ settings: settings || mapSettings(row as SettingsRow) })
}

async function adminStaffList(supabaseAdmin: SupabaseAdmin) {
  const staff = await loadStaff(supabaseAdmin)
  return ok(listPayload('staff', staff))
}

async function adminStaffSave(body: Json, supabaseAdmin: SupabaseAdmin) {
  if (Array.isArray(body.staff)) {
    return await syncConfirmers(body.staff, supabaseAdmin)
  }
  const input = asRecord(body.staff) || body
  if (input.delete === true || input.remove === true) {
    return await deleteConfirmer(String(input.id || ''), supabaseAdmin)
  }
  return await saveConfirmer(input, supabaseAdmin)
}

async function saveConfirmer(input: Json, supabaseAdmin: SupabaseAdmin) {
  const name = String(input.name ?? '').trim()
  const username = String(input.username ?? '')
    .trim()
    .toLowerCase()
  const password = String(input.password ?? '').trim()
  const id = String(input.id ?? '').trim()
  const existing = id ? await findStaff(supabaseAdmin, id) : await findStaffByUsername(supabaseAdmin, username)

  if (existing?.role === 'admin' || username === 'admin' || id === 'admin') {
    return fail(CODES.forbidden, 'The admin account cannot be changed here', 403)
  }

  if (existing) {
    if (!name && input.active === undefined && !password && !username) {
      return fail(CODES.validation, 'Nothing to update', 400)
    }
    const nextUsername = username || existing.username
    if (nextUsername === 'admin') return fail(CODES.conflict, 'Username is taken', 409)
    const taken = await findStaffByUsername(supabaseAdmin, nextUsername)
    if (taken && taken.id !== existing.id) return fail(CODES.conflict, 'Username is taken', 409)

    const update: Record<string, unknown> = {
      name: name || existing.name,
      username: nextUsername,
      role: 'confirmer',
      active: input.active === undefined ? existing.active !== false : input.active !== false,
    }
    if (password) update.password_hash = await hashPassword(password, supabaseAdmin)

    const { error } = await supabaseAdmin.from('staff').update(update).eq('id', existing.id)
    if (error) {
      if (isUniqueViolation(error)) return fail(CODES.conflict, 'Username is taken', 409)
      return fail(CODES.server, error.message || 'Could not save staff', 500)
    }
    if (update.active === false) {
      await supabaseAdmin.from('staff_sessions').delete().eq('staff_id', existing.id)
    }
    const staff = await loadStaff(supabaseAdmin)
    const person = staff.find((item) => item.id === existing.id)
    return ok({ staff: person, ...listPayload('staff', staff) })
  }

  if (!name || !username || !password) {
    return fail(CODES.validation, 'Name, username and password are required', 400)
  }
  if (await findStaffByUsername(supabaseAdmin, username)) {
    return fail(CODES.conflict, 'Username is taken', 409)
  }

  const person = {
    id: id || `staff-${Date.now()}`,
    name,
    username,
    password_hash: await hashPassword(password, supabaseAdmin),
    role: 'confirmer',
    active: input.active !== false,
  }
  const { error } = await supabaseAdmin.from('staff').insert(person)
  if (error) {
    if (isUniqueViolation(error)) return fail(CODES.conflict, 'Username is taken', 409)
    return fail(CODES.server, error.message || 'Could not save staff', 500)
  }
  const staff = await loadStaff(supabaseAdmin)
  return ok({ staff: mapStaff(person), ...listPayload('staff', staff) })
}

async function deleteConfirmer(id: string, supabaseAdmin: SupabaseAdmin) {
  if (!id) return fail(CODES.validation, 'Staff id is required', 400)
  const existing = await findStaff(supabaseAdmin, id)
  if (!existing) return fail(CODES.notFound, 'Staff not found', 404)
  if (existing.role === 'admin' || existing.username === 'admin') {
    return fail(CODES.forbidden, 'The admin account cannot be deleted', 403)
  }
  const { error } = await supabaseAdmin.from('staff').delete().eq('id', id)
  if (error) return fail(CODES.server, error.message || 'Could not delete staff', 500)
  const staff = await loadStaff(supabaseAdmin)
  return ok({ id, ...listPayload('staff', staff) })
}

async function syncConfirmers(list: unknown[], supabaseAdmin: SupabaseAdmin) {
  const current = await loadStaffRows(supabaseAdmin)
  const confirmers = current.filter((person) => person.role === 'confirmer')
  const incoming = list.map((item) => asRecord(item) || {})
  const keepIds = new Set(incoming.map((item) => String(item.id || '')).filter(Boolean))

  for (const person of confirmers) {
    if (!keepIds.has(person.id)) {
      const { error } = await supabaseAdmin.from('staff').delete().eq('id', person.id)
      if (error) return fail(CODES.server, error.message || 'Could not update staff', 500)
    }
  }

  for (const item of incoming) {
    const result = await saveConfirmer(item, supabaseAdmin)
    const payload = await result.clone().json()
    if (payload?.code !== CODES.success) return result
  }

  const staff = await loadStaff(supabaseAdmin)
  return ok(listPayload('staff', staff))
}

async function loadOrders(supabaseAdmin: SupabaseAdmin) {
  const [{ data: orderRows, error: orderError }, { data: itemRows, error: itemError }, { data: noteRows, error: noteError }] =
    await Promise.all([
      supabaseAdmin.from('orders').select('*').order('created_at', { ascending: false }),
      supabaseAdmin.from('order_items').select('*').order('sort_order', { ascending: true }),
      supabaseAdmin.from('order_notes').select('*').order('created_at', { ascending: true }),
    ])
  if (orderError) throw new Error(orderError.message || 'Could not load orders')
  if (itemError) throw new Error(itemError.message || 'Could not load order items')
  if (noteError) throw new Error(noteError.message || 'Could not load order notes')

  const itemsByOrder = groupBy((itemRows || []) as OrderItemRow[], (row) => row.order_id)
  const notesByOrder = groupBy((noteRows || []) as NoteRow[], (row) => row.order_id)
  return ((orderRows || []) as OrderRow[]).map((row) =>
    mapOrder(row, itemsByOrder.get(row.id) || [], notesByOrder.get(row.id) || [], []),
  )
}

async function loadOrder(supabaseAdmin: SupabaseAdmin, id: string) {
  const { data, error } = await supabaseAdmin.from('orders').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message || 'Could not load order')
  if (!data) return null
  const [{ data: items, error: itemError }, { data: notes, error: noteError }, { data: history, error: historyError }] =
    await Promise.all([
      supabaseAdmin.from('order_items').select('*').eq('order_id', id).order('sort_order', { ascending: true }),
      supabaseAdmin.from('order_notes').select('*').eq('order_id', id).order('created_at', { ascending: true }),
      supabaseAdmin.from('order_history').select('*').eq('order_id', id).order('at', { ascending: true }),
    ])
  if (itemError) throw new Error(itemError.message || 'Could not load order items')
  if (noteError) throw new Error(noteError.message || 'Could not load order notes')
  if (historyError) throw new Error(historyError.message || 'Could not load order history')
  return mapOrder(data as OrderRow, (items || []) as OrderItemRow[], (notes || []) as NoteRow[], (history || []) as HistoryRow[])
}

async function loadProducts(supabaseAdmin: SupabaseAdmin): Promise<AdminProduct[]> {
  const [{ data: productRows, error: productError }, { data: colorRows, error: colorError }] = await Promise.all([
    supabaseAdmin.from('products').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
    supabaseAdmin.from('product_colors').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
  ])
  if (productError) throw new Error(productError.message || 'Could not load products')
  if (colorError) throw new Error(colorError.message || 'Could not load product colors')
  const colorsByProduct = groupBy((colorRows || []) as ColorRow[], (row) => row.product_id)
  return ((productRows || []) as ProductRow[]).map((row) => mapProduct(row, colorsByProduct.get(row.id) || []))
}

async function loadProduct(supabaseAdmin: SupabaseAdmin, id: string) {
  const { data, error } = await supabaseAdmin.from('products').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message || 'Could not load product')
  if (!data) return null
  const { data: colors, error: colorError } = await supabaseAdmin
    .from('product_colors')
    .select('*')
    .eq('product_id', id)
    .order('sort_order', { ascending: true })
  if (colorError) throw new Error(colorError.message || 'Could not load product colors')
  return mapProduct(data as ProductRow, (colors || []) as ColorRow[])
}

async function loadCategories(supabaseAdmin: SupabaseAdmin): Promise<AdminCategory[]> {
  const { data, error } = await supabaseAdmin
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw new Error(error.message || 'Could not load categories')
  return ((data || []) as CategoryRow[]).map(mapCategory)
}

async function loadSettings(supabaseAdmin: SupabaseAdmin): Promise<AdminSettings | null> {
  const { data, error } = await supabaseAdmin.from('settings').select('*').eq('id', 1).maybeSingle()
  if (error) throw new Error(error.message || 'Could not load settings')
  if (!data) return null
  return mapSettings(data as SettingsRow)
}

async function loadStaff(supabaseAdmin: SupabaseAdmin): Promise<AdminStaff[]> {
  return (await loadStaffRows(supabaseAdmin)).filter((person) => person.role === 'confirmer').map(mapStaff)
}

async function loadStaffRows(supabaseAdmin: SupabaseAdmin): Promise<StaffRow[]> {
  const { data, error } = await supabaseAdmin.from('staff').select('id, name, username, role, active').order('username', {
    ascending: true,
  })
  if (error) throw new Error(error.message || 'Could not load staff')
  return (data || []) as StaffRow[]
}

async function findStaff(supabaseAdmin: SupabaseAdmin, id: string) {
  const { data, error } = await supabaseAdmin.from('staff').select('id, name, username, role, active').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message || 'Could not load staff')
  return (data as StaffRow | null) || null
}

async function findStaffByUsername(supabaseAdmin: SupabaseAdmin, username: string) {
  if (!username) return null
  const rows = await loadStaffRows(supabaseAdmin)
  return rows.find((row) => String(row.username || '').toLowerCase() === username.toLowerCase()) || null
}

async function insertHistory(
  supabaseAdmin: SupabaseAdmin,
  orderId: string,
  session: StaffSession,
  action: string,
  extra: Record<string, unknown>,
) {
  const { error } = await supabaseAdmin.from('order_history').insert({
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    order_id: orderId,
    at: new Date().toISOString(),
    actor_id: session.id,
    actor_name: session.name,
    actor_role: session.role,
    action,
    extra,
  })
  if (error) throw new Error(error.message || 'Could not save history')
}

async function nextSortOrder(supabaseAdmin: SupabaseAdmin, table: string, prepend: boolean) {
  const { data, error } = await supabaseAdmin.from(table).select('sort_order')
  if (error) throw new Error(error.message || 'Could not allocate sort order')
  const values = ((data || []) as Array<{ sort_order: number }>).map((row) => Number(row.sort_order || 0))
  if (!values.length) return 0
  return prepend ? Math.min(...values) - 1 : Math.max(...values) + 1
}

function mapOrder(row: OrderRow, items: OrderItemRow[], notes: NoteRow[], history: HistoryRow[]) {
  const created = row.created_at ? new Date(row.created_at) : new Date()
  const dateIso = Number.isNaN(created.getTime()) ? '' : dateIsoFrom(created)
  return {
    id: row.id,
    customer: row.customer,
    phone: row.phone,
    wilayaCode: row.wilaya_code || '',
    wilaya: row.wilaya,
    commune: row.commune,
    delivery: row.delivery,
    note: row.note || '',
    status: row.status,
    subtotal: Number(row.subtotal || 0),
    packages: Number(row.packages || 1),
    deliveryPrice: Number(row.delivery_price || 0),
    total: Number(row.total || 0),
    date: dateIso,
    dateIso,
    createdAt: row.created_at,
    items: items
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      .map((item) => ({
        productId: item.product_id || '',
        colorId: item.color_id || '',
        name: asI18n(item.name),
        size: item.size,
        color: item.color ? asI18n(item.color) : emptyI18n(),
        qty: Number(item.qty || 0),
        price: Number(item.price || 0),
      })),
    staffNotes: notes.map(mapNote),
    history: history.map(mapHistory),
  }
}

function mapNote(row: NoteRow) {
  return {
    id: row.id,
    text: row.text,
    handled: row.handled === true,
    authorId: row.author_id || '',
    authorName: row.author_name || '',
    authorRole: row.author_role || '',
    createdAt: row.created_at,
  }
}

function mapHistory(row: HistoryRow) {
  const extra = row.extra && typeof row.extra === 'object' && !Array.isArray(row.extra) ? (row.extra as Json) : {}
  return {
    id: row.id,
    at: row.at,
    actorId: row.actor_id || '',
    actorName: row.actor_name || '',
    actorRole: row.actor_role || '',
    action: row.action,
    ...extra,
  }
}

function mapProduct(row: ProductRow, colors: ColorRow[]): AdminProduct {
  const flags = Array.isArray(row.flags) ? row.flags.filter(Boolean) : []
  const mappedColors = colors
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id))
    .map((color) => ({
      id: color.id,
      name: asI18n(color.name),
      hex: color.hex,
      image: color.image,
      focus: color.focus || 'center',
    }))
  return {
    id: row.id,
    name: asI18n(row.name),
    blurb: asI18n(row.blurb),
    description: asI18n(row.description),
    price: Number(row.price || 0),
    flags,
    badge: flags[0] || '',
    category: row.category_id,
    isNew: flags.includes('Nouveauté'),
    available: row.available !== false,
    packageCoeff: normalizeCoeff({ num: row.package_num, den: row.package_den }),
    mainColorId: row.main_color_id || mappedColors[0]?.id || '',
    material: asI18n(row.material),
    cut: asI18n(row.cut),
    care: asI18n(row.care),
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    colors: mappedColors,
  }
}

function mapCategory(row: CategoryRow): AdminCategory {
  return {
    id: row.id,
    name: asI18n(row.name),
    detail: asI18n(row.detail),
    image: row.image || '',
  }
}

function mapSettings(row: SettingsRow): AdminSettings {
  return {
    homePrice: Number(row.home_price ?? 800),
    deskPrice: Number(row.desk_price ?? 600),
    hours: asI18n(row.hours),
    heroKicker: asI18n(row.hero_kicker),
    heroTitle: asI18n(row.hero_title),
    heroSeason: asI18n(row.hero_season),
    heroText: asI18n(row.hero_text),
    shopOpen: row.shop_open !== false,
  }
}

function mapStaff(row: StaffRow): AdminStaff {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    role: row.role,
    active: row.active !== false,
  }
}

function canSetStatus(from: string, to: string, role: string) {
  if (!from || !to || from === to) return false
  if (role === 'admin') return ORDER_STATUSES.includes(to)
  return (CONFIRMER_NEXT[from] || []).includes(to)
}

function findProduct(products: AdminProduct[], item: Json) {
  const productId = String(item.productId || '')
  return (
    products.find((product) => product.id === productId) ||
    products.find((product) => sameI18n(product.name, item.name)) ||
    null
  )
}

function findColor(product: AdminProduct | null, item: Json) {
  if (!product) return null
  const colorId = String(item.colorId || '')
  return (
    product.colors.find((color) => color.id === colorId) ||
    product.colors.find((color) => sameI18n(color.name, item.color)) ||
    product.colors[0] ||
    null
  )
}

function packageCount(lines: Array<{ qty: number; packageCoeff: Coeff }>) {
  if (!lines.length) return 0
  const load = lines.reduce((sum, line) => {
    const coeff = normalizeCoeff(line.packageCoeff)
    return sum + Number(line.qty || 0) * (coeff.num / coeff.den)
  }, 0)
  const rounded = Math.round(load * 1000) / 1000
  return Math.max(1, Math.ceil(rounded))
}

function normalizeCoeff(coeff: { num?: unknown; den?: unknown } | null | undefined): Coeff {
  const num = Number(coeff?.num)
  const den = Number(coeff?.den)
  if (num > 0 && den > 0) return { num, den }
  return { num: 1, den: 1 }
}

function asI18n(value: unknown): I18n {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
    const fr = String(record.fr ?? '').trim()
    const en = String(record.en ?? fr).trim()
    const ar = String(record.ar ?? fr).trim()
    return { fr, en: en || fr, ar: ar || fr }
  }
  if (typeof value === 'string' && value.trim()) {
    const text = value.trim()
    return { fr: text, en: text, ar: text }
  }
  return emptyI18n()
}

function trimI18n(value: unknown): I18n {
  return asI18n(value)
}

function emptyI18n(): I18n {
  return { fr: '', en: '', ar: '' }
}

function i18nFilled(value: unknown) {
  const next = asI18n(value)
  return Boolean(next.fr && next.en && next.ar)
}

function optionalI18nOk(value: unknown) {
  const current = asI18n(value)
  const any = Boolean(current.fr || current.en || current.ar)
  return !any || i18nFilled(value)
}

function sameI18n(left: unknown, right: unknown) {
  if (left == null || right == null) return false
  if (left === right) return true
  const a = asI18n(left)
  const b = asI18n(right)
  return Boolean((a.fr && a.fr === b.fr) || (a.en && a.en === b.en) || (a.ar && a.ar === b.ar))
}

function slugify(value: unknown) {
  const text = asI18n(value).fr || String(value || '')
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `item-${Date.now()}`
  )
}

function isDeskDelivery(value: unknown) {
  return value === 'Au bureau' || value === 'desk'
}

function dateIsoFrom(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Algiers',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function asRecord(value: unknown): Json | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Json
  return null
}

function groupBy<T>(rows: T[], key: (row: T) => string) {
  const map = new Map<string, T[]>()
  for (const row of rows) {
    const id = key(row)
    const list = map.get(id) || []
    list.push(row)
    map.set(id, list)
  }
  return map
}

function isUniqueViolation(error: { code?: string; message?: string }) {
  return error?.code === '23505' || /duplicate|unique/i.test(String(error?.message || ''))
}
