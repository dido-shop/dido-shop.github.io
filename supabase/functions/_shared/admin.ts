import { CODES, fail, ok, pagePayload } from './envelope.ts'
import { localize, pageRange, readLang, readPage, type Lang } from './lang.ts'
import locations from './locations.json' with { type: 'json' }
import {
  hashPassword,
  loginStaff,
  logoutStaff,
  sessionAction,
  type StaffSession,
} from './auth.ts'
import { deleteUnusedImagekitUrls } from './imagekit.ts'
import { smallImageUrl } from './images.ts'
import { readRequestMeta } from './guard.ts'
import { deletePushSubscription, notifyStaff, savePushSubscription, vapidPublicKey } from './push.ts'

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
  image_small?: string | null
  sort_order: number
}

type ColorRow = {
  product_id: string
  id: string
  name: unknown
  hex: string
  image: string
  image_small?: string | null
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
  client_ip?: string | null
  forwarded_for?: string | null
  user_agent?: string | null
  consent?: boolean | null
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
  colors: Array<{ id: string; name: I18n; hex: string; image: string; imageSmall: string; focus: string }>
}

type AdminCategory = {
  id: string
  name: I18n
  detail: I18n
  image: string
  imageSmall: string
}

type AdminSettings = {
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
  'admin.products.search',
  'admin.notes.list',
  'admin.note.create',
  'admin.note.handled',
  'admin.push.key',
  'admin.push.subscribe',
  'admin.push.unsubscribe',
])
const STAFF_ACTIONS = new Set(['staff.login', 'staff.logout', 'staff.session'])

export async function handleAdmin(
  action: string,
  body: Json,
  supabaseAdmin: SupabaseAdmin,
  session: StaffSession | null,
  req?: Request,
) {
  try {
    if (action === 'staff.login') return await loginStaff(body || {}, supabaseAdmin, req)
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
        return await adminDashboard(body, supabaseAdmin)
      case 'admin.orders.list':
        return await adminOrdersList(body, supabaseAdmin)
      case 'admin.order.get':
        return await adminOrderGet(body, supabaseAdmin)
      case 'admin.order.status':
        return await adminOrderStatus(body, supabaseAdmin, session)
      case 'admin.order.items':
        return await adminOrderItems(body, supabaseAdmin, session)
      case 'admin.order.delete':
        return await adminOrderDelete(body, supabaseAdmin)
      case 'admin.notes.list':
        return await adminNotesList(body, supabaseAdmin)
      case 'admin.note.get':
        return await adminNoteGet(body, supabaseAdmin)
      case 'admin.note.create':
        return await adminNoteCreate(body, supabaseAdmin, session)
      case 'admin.note.handled':
        return await adminNoteHandled(body, supabaseAdmin)
      case 'admin.note.delete':
        return await adminNoteDelete(body, supabaseAdmin, session)
      case 'admin.products.list':
        return await adminProductsList(body, supabaseAdmin)
      case 'admin.product.get':
        return await adminProductGet(body, supabaseAdmin)
      case 'admin.products.search':
        return await adminProductsSearch(body, supabaseAdmin)
      case 'admin.product.save':
        return await adminProductSave(body, supabaseAdmin)
      case 'admin.product.delete':
        return await adminProductDelete(body, supabaseAdmin)
      case 'admin.product.move':
        return await adminCatalogMove(body, supabaseAdmin, 'products')
      case 'admin.categories.list':
        return await adminCategoriesList(body, supabaseAdmin)
      case 'admin.category.get':
        return await adminCategoryGet(body, supabaseAdmin)
      case 'admin.categories.options':
        return await adminCategoriesOptions(body, supabaseAdmin)
      case 'admin.category.save':
        return await adminCategorySave(body, supabaseAdmin)
      case 'admin.category.delete':
        return await adminCategoryDelete(body, supabaseAdmin)
      case 'admin.category.move':
        return await adminCatalogMove(body, supabaseAdmin, 'categories')
      case 'admin.settings.get':
        return await adminSettingsGet(supabaseAdmin)
      case 'admin.settings.save':
        return await adminSettingsSave(body, supabaseAdmin)
      case 'admin.staff.list':
        return await adminStaffList(body, supabaseAdmin)
      case 'admin.staff.save':
        return await adminStaffSave(body, supabaseAdmin)
      case 'admin.usage':
        return await adminUsage(supabaseAdmin)
      case 'admin.push.key':
        return ok({ publicKey: vapidPublicKey() })
      case 'admin.push.subscribe':
        return await adminPushSubscribe(body, supabaseAdmin, session, req)
      case 'admin.push.unsubscribe':
        return await adminPushUnsubscribe(body, supabaseAdmin, session)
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

async function adminDashboard(body: Json, supabaseAdmin: SupabaseAdmin) {
  const lang = readLang(body.lang)
  const [{ data: orderRows, error: orderError }, { data: productRows, error: productError }, { count: categoryCount, error: categoryError }] =
    await Promise.all([
      supabaseAdmin.from('orders').select('id, customer, phone, wilaya_code, wilaya, status, total, subtotal, packages, delivery, created_at').order('created_at', { ascending: false }),
      supabaseAdmin.from('products').select('id, name, available, main_color_id'),
      supabaseAdmin.from('categories').select('id', { count: 'exact', head: true }),
    ])
  if (orderError) return fail(CODES.server, orderError.message || 'Could not load orders', 500)
  if (productError) return fail(CODES.server, productError.message || 'Could not load products', 500)
  if (categoryError) return fail(CODES.server, categoryError.message || 'Could not load categories', 500)

  const orders = (orderRows || []) as Array<Pick<OrderRow, 'id' | 'customer' | 'phone' | 'wilaya_code' | 'wilaya' | 'status' | 'total' | 'subtotal' | 'packages' | 'delivery' | 'created_at'>>
  const products = (productRows || []) as Array<{ id: string; name: unknown; available: boolean; main_color_id: string | null }>
  const activeOrders = orders.filter((order) => order.status !== 'Annulée')
  const revenue = activeOrders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const wilayaCounts: Record<string, number> = {}
  orders.forEach((order) => {
    const label = localizedWilaya(order.wilaya_code, order.wilaya, lang)
    if (!label) return
    wilayaCounts[label] = (wilayaCounts[label] || 0) + 1
  })
  const unavailable = products.filter((product) => product.available === false)

  return ok({
    revenue,
    orders: orders.length,
    fresh: orders.filter((order) => order.status === 'Nouvelle').length,
    delivered: orders.filter((order) => order.status === 'Livrée').length,
    average: activeOrders.length ? Math.round(revenue / activeOrders.length) : 0,
    products: products.length,
    unavailable: unavailable.length,
    categories: Number(categoryCount || 0),
    home: orders.filter((order) => !isDeskDelivery(order.delivery)).length,
    desk: orders.filter((order) => isDeskDelivery(order.delivery)).length,
    statuses: ORDER_STATUSES.map((status) => ({
      status,
      label: status,
      value: orders.filter((order) => order.status === status).length,
    })),
    topWilayas: Object.entries(wilayaCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value]) => ({ label, value })),
    latestOrders: orders.slice(0, 6).map((order) => orderListRow(order, lang)),
    orderMoney: orders.map((order) => ({
      status: order.status,
      subtotal: Number(order.subtotal || 0),
      packages: Number(order.packages || 1),
      wilayaCode: order.wilaya_code || '',
      delivery: order.delivery,
      total: Number(order.total || 0),
    })),
    unavailableProducts: unavailable.map((product) => ({
      id: product.id,
      name: localize(product.name, lang),
    })),
  })
}

async function adminOrdersList(body: Json, supabaseAdmin: SupabaseAdmin) {
  const lang = readLang(body.lang)
  const page = readPage(body.page)
  const pageSize = 6
  const { from, to } = pageRange(page, pageSize)
  let query = applyOrderFilters(
    supabaseAdmin
      .from('orders')
      .select('id, customer, phone, wilaya_code, wilaya, total, subtotal, packages, status, created_at, delivery', { count: 'exact' })
      .order('created_at', { ascending: false }),
    body,
  )

  const { data, error, count } = await query.range(from, to)
  if (error && isRangeError(error)) {
    const counted = await countOrders(body, supabaseAdmin)
    if (counted.error) return fail(CODES.server, counted.error || 'Could not load orders', 500)
    return ok(pagePayload('orders', [], counted.count, page, pageSize))
  }
  if (error) return fail(CODES.server, error.message || 'Could not load orders', 500)
  const orders = ((data || []) as OrderRow[]).map((order) => orderListRow(order, lang))
  return ok(pagePayload('orders', orders, Number(count || 0), page, pageSize))
}

async function adminOrderGet(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? '').trim()
  if (!id) return fail(CODES.validation, 'Order id is required', 400)
  const payload = await orderScreenPayload(supabaseAdmin, id, readLang(body.lang))
  if (!payload) return fail(CODES.notFound, 'Order not found', 404)
  return ok(payload)
}

async function adminOrderStatus(body: Json, supabaseAdmin: SupabaseAdmin, session: StaffSession) {
  const id = String(body.id ?? '').trim()
  const status = String(body.status ?? '').trim()
  if (!id || !status) return fail(CODES.validation, 'Order id and status are required', 400)
  if (!ORDER_STATUSES.includes(status)) return fail(CODES.validation, 'Invalid status', 400)

  const current = await loadOrder(supabaseAdmin, id)
  if (!current) return fail(CODES.notFound, 'Order not found', 404)
  if (current.status === status) {
    const payload = await orderScreenPayload(supabaseAdmin, id, readLang(body.lang))
    return ok(payload || { order: localizeOrder(current, readLang(body.lang)) })
  }
  if (!canSetStatus(current.status, status, session.role)) {
    return fail(CODES.forbidden, 'Status change is not allowed', 403)
  }

  const { error } = await supabaseAdmin.from('orders').update({ status }).eq('id', id)
  if (error) return fail(CODES.server, error.message || 'Could not update status', 500)

  await insertHistory(supabaseAdmin, id, session, 'status', { from: current.status, to: status })
  const payload = await orderScreenPayload(supabaseAdmin, id, readLang(body.lang))
  return ok(payload || { order: null })
}

async function adminOrderItems(body: Json, supabaseAdmin: SupabaseAdmin, session: StaffSession) {
  const id = String(body.id ?? '').trim()
  const items = Array.isArray(body.items) ? body.items : null
  if (!id) return fail(CODES.validation, 'Order id is required', 400)
  if (!items || items.length === 0) return fail(CODES.validation, 'Order needs at least one item', 400)

  const current = await loadOrder(supabaseAdmin, id)
  if (!current) return fail(CODES.notFound, 'Order not found', 404)

  const products = await loadProducts(supabaseAdmin)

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
      delivery_price: 0,
      total: subtotal,
    })
    .eq('id', id)
  if (orderError) return fail(CODES.server, orderError.message || 'Could not update order totals', 500)

  await insertHistory(supabaseAdmin, id, session, 'items', {})
  const payload = await orderScreenPayload(supabaseAdmin, id, readLang(body.lang))
  return ok(payload || { order: null })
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

async function adminNotesList(body: Json, supabaseAdmin: SupabaseAdmin) {
  const page = readPage(body.page)
  const pageSize = 10
  const { from, to } = pageRange(page, pageSize)
  const phoneOrderIds = await notePhoneOrderIds(body, supabaseAdmin)
  let query = applyNoteFilters(
    supabaseAdmin
      .from('order_notes')
      .select('id, order_id, text, handled, author_id, author_name, author_role, created_at, orders(customer, phone)', { count: 'exact' })
      .order('created_at', { ascending: false }),
    body,
    phoneOrderIds,
  )

  const { data, error, count } = await query.range(from, to)
  const authors = await loadNoteAuthors(supabaseAdmin)
  if (error && isRangeError(error)) {
    const counted = await countNotes(body, supabaseAdmin)
    if (counted.error) return fail(CODES.server, counted.error || 'Could not load notes', 500)
    return ok({ ...pagePayload('notes', [], counted.count, page, pageSize), authors })
  }
  if (error) return fail(CODES.server, error.message || 'Could not load notes', 500)
  const notes = ((data || []) as Array<NoteRow & { orders?: { customer?: string; phone?: string } | null }>).map((note) => ({
    id: note.id,
    text: note.text,
    handled: note.handled === true,
    authorName: note.author_name || '',
    createdAt: note.created_at,
    orderId: note.order_id,
    customer: note.orders?.customer || '',
    phone: note.orders?.phone || '',
  }))
  return ok({ ...pagePayload('notes', notes, Number(count || 0), page, pageSize), authors })
}

async function adminNoteGet(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? body.noteId ?? '').trim()
  if (!id) return fail(CODES.validation, 'Note id is required', 400)
  const { data, error } = await supabaseAdmin.from('order_notes').select('*').eq('id', id).maybeSingle()
  if (error) return fail(CODES.server, error.message || 'Could not load note', 500)
  if (!data) return fail(CODES.notFound, 'Note not found', 404)
  const note = data as NoteRow
  const payload = await orderScreenPayload(supabaseAdmin, note.order_id, readLang(body.lang))
  if (!payload) return fail(CODES.notFound, 'Order not found', 404)
  return ok({ note: slimNote(mapNote(note)), ...payload })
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
  if (session.role === 'confirmer') {
    try {
      await notifyStaff(supabaseAdmin, 'admin-note', {
        title: `Note de ${session.name}`,
        body: `${orderId} · ${text.slice(0, 80)}`,
        url: `./#/admin/notes/${note.id}?commande=${orderId}`,
      })
    } catch {
      /* note is already saved */
    }
  }
  const payload = await orderScreenPayload(supabaseAdmin, orderId, readLang(body.lang))
  return ok({ note: slimNote(mapNote(note as NoteRow)), ...(payload || { order: null }) })
}

async function adminPushSubscribe(
  body: Json,
  supabaseAdmin: SupabaseAdmin,
  session: StaffSession,
  req?: Request,
) {
  const saved = await savePushSubscription(
    supabaseAdmin,
    session.id,
    body,
    req ? readRequestMeta(req).userAgent : '',
  )
  if (!saved) return fail(CODES.validation, 'Notification subscription is incomplete', 400)
  return ok({ subscribed: true })
}

async function adminPushUnsubscribe(body: Json, supabaseAdmin: SupabaseAdmin, session: StaffSession) {
  await deletePushSubscription(supabaseAdmin, session.id, String(body.endpoint || '').trim())
  return ok({ subscribed: false })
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
  const payload = await orderScreenPayload(supabaseAdmin, orderId, readLang(body.lang))
  return ok({
    note: slimNote(mapNote({ ...(data as NoteRow), handled: body.handled })),
    ...(payload || { order: null }),
  })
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
  const payload = await orderScreenPayload(supabaseAdmin, orderId, readLang(body.lang))
  return ok({ id: noteId, ...(payload || { order: null }) })
}

async function adminProductsList(body: Json, supabaseAdmin: SupabaseAdmin) {
  const lang = readLang(body.lang)
  const page = readPage(body.page)
  const pageSize = 12
  const { from, to } = pageRange(page, pageSize)
  let query = applyProductFilters(
    supabaseAdmin
      .from('products')
      .select('id, name, price, available, main_color_id, category_id, flags', { count: 'exact' })
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    body,
  )

  const { data, error, count } = await query.range(from, to)
  if (error && isRangeError(error)) {
    const counted = await countAdminProducts(body, supabaseAdmin)
    if (counted.error) return fail(CODES.server, counted.error || 'Could not load products', 500)
    return ok(pagePayload('products', [], counted.count, page, pageSize))
  }
  if (error) return fail(CODES.server, error.message || 'Could not load products', 500)
  const rows = (data || []) as ProductRow[]
  const covers = await loadCoverMap(supabaseAdmin, rows)
  const products = rows.map((row) => ({
    id: row.id,
    name: localize(row.name, lang),
    price: Number(row.price || 0),
    available: row.available !== false,
    image: covers.get(row.id)?.image || '',
    focus: covers.get(row.id)?.focus || 'center',
  }))
  return ok(pagePayload('products', products, Number(count || 0), page, pageSize))
}

async function adminProductGet(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? '').trim()
  if (!id) return fail(CODES.validation, 'Product id is required', 400)
  const product = await loadProduct(supabaseAdmin, id)
  if (!product) return fail(CODES.notFound, 'Product not found', 404)
  return ok({ product })
}

async function adminProductsSearch(body: Json, supabaseAdmin: SupabaseAdmin) {
  const lang = readLang(body.lang)
  const search = cleanSearch(body.query)
  let query = supabaseAdmin
    .from('products')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
    .limit(8)
  if (search) query = query.or(`name->>fr.ilike.%${search}%,name->>en.ilike.%${search}%,name->>ar.ilike.%${search}%,blurb->>fr.ilike.%${search}%`)
  const { data, error } = await query
  if (error) return fail(CODES.server, error.message || 'Could not search products', 500)
  const products = await attachAdminColors(supabaseAdmin, (data || []) as ProductRow[])
  return ok({
    products: products.map((product) => ({
      id: product.id,
      name: localize(product.name, lang),
      blurb: localize(product.blurb, lang),
      price: product.price,
      available: product.available,
      category: product.category,
      mainColorId: product.mainColorId,
      packageCoeff: product.packageCoeff,
      sizes: product.sizes,
      colors: product.colors.map((color) => ({
        id: color.id,
        name: localize(color.name, lang),
        hex: color.hex,
        image: color.imageSmall || smallImageUrl(color.image),
        focus: color.focus,
      })),
    })),
  })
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
    const imageSmall = smallImageUrl(image, color.imageSmall || color.image_small)
    if (!i18nFilled(colorName) || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex) || !image) {
      return fail(CODES.validation, 'Each color needs a name, hex and image', 400)
    }
    colors.push({
      id: String(color.id || slugify(colorName)),
      name: colorName,
      hex,
      image,
      imageSmall,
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
      image_small: color.imageSmall,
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
  const previousUrls = (existing?.colors || []).flatMap((color) => [color.image, color.imageSmall])
  const nextUrls = new Set(colors.flatMap((color) => [color.image, color.imageSmall].map((url) => String(url || '').split('?')[0])))
  const staleUrls = previousUrls.filter((url) => url && !nextUrls.has(String(url).split('?')[0]))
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
  const imageUrls = (existing.colors || []).flatMap((color) => [color.image, color.imageSmall])
  const { error } = await supabaseAdmin.from('products').delete().eq('id', id)
  if (error) return fail(CODES.server, error.message || 'Could not delete product', 500)
  if (imageUrls.length) {
    const referenced = await referencedProductImages(supabaseAdmin)
    await deleteUnusedImagekitUrls(imageUrls, referenced)
  }
  return ok({ id })
}

async function referencedProductImages(supabaseAdmin: SupabaseAdmin) {
  const { data, error } = await supabaseAdmin.from('product_colors').select('image, image_small')
  if (error) return new Set<string>()
  return new Set(
    ((data || []) as Array<{ image?: string; image_small?: string }>)
      .flatMap((row) => [row.image, row.image_small])
      .map((url) => String(url || '').split('?')[0])
      .filter(Boolean),
  )
}

async function adminCategoriesList(body: Json, supabaseAdmin: SupabaseAdmin) {
  const lang = readLang(body.lang)
  const page = readPage(body.page)
  const pageSize = 12
  const categories = await loadCategories(supabaseAdmin)
  const search = cleanSearch(body.query).toLowerCase()
  const filtered = search
    ? categories.filter((category) =>
        [category.name.fr, category.name.en, category.name.ar, category.detail.fr, category.detail.en, category.detail.ar]
          .join(' ')
          .toLowerCase()
          .includes(search),
      )
    : categories
  const start = (page - 1) * pageSize
  const pageRows = filtered.slice(start, start + pageSize)
  const counts = await categoryProductCounts(supabaseAdmin, pageRows.map((category) => category.id))
  const rows = pageRows.map((category) => ({
    id: category.id,
    name: localize(category.name, lang),
    detail: localize(category.detail, lang),
    image: category.imageSmall || smallImageUrl(category.image),
    product_count: counts.get(category.id) || 0,
  }))
  return ok(pagePayload('categories', rows, filtered.length, page, pageSize))
}

async function adminCategoryGet(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = String(body.id ?? '').trim()
  if (!id) return fail(CODES.validation, 'Category id is required', 400)
  const category = (await loadCategories(supabaseAdmin)).find((item) => item.id === id)
  if (!category) return fail(CODES.notFound, 'Category not found', 404)
  const counts = await categoryProductCounts(supabaseAdmin, [id])
  return ok({ category, product_count: counts.get(id) || 0 })
}

async function adminCategoriesOptions(body: Json, supabaseAdmin: SupabaseAdmin) {
  const lang = readLang(body.lang)
  const categories = await loadCategories(supabaseAdmin)
  return ok({
    categories: categories
      .filter((category) => category.id !== 'nouveautes')
      .map((category) => ({ id: category.id, name: localize(category.name, lang) })),
  })
}

async function adminCategorySave(body: Json, supabaseAdmin: SupabaseAdmin) {
  const input = asRecord(body.category) || body
  const name = trimI18n(input.name)
  const detail = trimI18n(input.detail)
  const image = String(input.image || '').trim()
  const imageSmall = smallImageUrl(image, input.imageSmall || input.image_small)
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
    image_small: imageSmall,
    sort_order: existing ? undefined : await nextSortOrder(supabaseAdmin, 'categories', false),
  }

  if (existing) {
    const { error } = await supabaseAdmin.from('categories').update({ name, detail, image, image_small: imageSmall }).eq('id', id)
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

  const row = {
    hours,
    hero_kicker: heroKicker,
    hero_title: heroTitle,
    hero_season: heroSeason,
    hero_text: heroText,
    shop_open: input.shopOpen !== false && input.shop_open !== false,
  }

  const { error } = await supabaseAdmin.from('settings').update(row).eq('id', 1)
  if (error) return fail(CODES.server, error.message || 'Could not save settings', 500)
  const settings = await loadSettings(supabaseAdmin)
  return ok({ settings: settings || mapSettings({ id: 1, ...row } as SettingsRow) })
}

async function adminStaffList(body: Json, supabaseAdmin: SupabaseAdmin) {
  const page = readPage(body.page)
  const pageSize = 10
  const search = cleanSearch(body.query).toLowerCase()
  const status = String(body.status || 'all')
  let staff = await loadStaff(supabaseAdmin)
  if (status === 'on') staff = staff.filter((person) => person.active !== false)
  if (status === 'off') staff = staff.filter((person) => person.active === false)
  if (search) {
    staff = staff.filter((person) => `${person.name} ${person.username}`.toLowerCase().includes(search))
  }
  const start = (page - 1) * pageSize
  return ok(pagePayload('staff', staff.slice(start, start + pageSize), staff.length, page, pageSize))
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

async function adminCatalogMove(body: Json, supabaseAdmin: SupabaseAdmin, table: 'products' | 'categories') {
  const id = String(body.id ?? '').trim()
  const direction = body.direction === 'down' ? 1 : body.direction === 'up' ? -1 : 0
  if (!id || !direction) return fail(CODES.validation, 'Move is incomplete', 400)

  const { data, error } = await supabaseAdmin.from(table).select('id, sort_order').order('sort_order', { ascending: true }).order('id', { ascending: true })
  if (error) return fail(CODES.server, error.message || 'Could not load order', 500)
  const rows = ((data || []) as Array<{ id: string; sort_order: number }>).slice()
  const index = rows.findIndex((row) => row.id === id)
  const swapIndex = index + direction
  if (index < 0 || swapIndex < 0 || swapIndex >= rows.length) return ok({ id, moved: false })

  const current = rows[index]
  const other = rows[swapIndex]
  const currentOrder = Number(current.sort_order || 0)
  const otherOrder = Number(other.sort_order || 0)
  const nextCurrent = currentOrder === otherOrder ? otherOrder + direction : otherOrder
  const nextOther = currentOrder === otherOrder ? currentOrder : currentOrder

  const first = await supabaseAdmin.from(table).update({ sort_order: nextCurrent }).eq('id', current.id)
  if (first.error) return fail(CODES.server, first.error.message || 'Could not move item', 500)
  const second = await supabaseAdmin.from(table).update({ sort_order: nextOther }).eq('id', other.id)
  if (second.error) return fail(CODES.server, second.error.message || 'Could not move item', 500)
  return ok({ id, moved: true })
}

async function nextSortOrder(supabaseAdmin: SupabaseAdmin, table: string, prepend: boolean) {
  const { data, error } = await supabaseAdmin.from(table).select('sort_order')
  if (error) throw new Error(error.message || 'Could not allocate sort order')
  const values = ((data || []) as Array<{ sort_order: number }>).map((row) => Number(row.sort_order || 0))
  if (!values.length) return 0
  return prepend ? Math.min(...values) - 1 : Math.max(...values) + 1
}

function orderListRow(
  order: Pick<OrderRow, 'id' | 'customer' | 'phone' | 'wilaya_code' | 'wilaya' | 'total' | 'subtotal' | 'packages' | 'delivery' | 'status'>,
  lang: Lang,
) {
  return {
    id: order.id,
    customer: order.customer,
    phone: order.phone,
    wilayaCode: order.wilaya_code || '',
    wilaya: localizedWilaya(order.wilaya_code, order.wilaya, lang),
    delivery: order.delivery,
    packages: Number(order.packages || 1),
    subtotal: Number(order.subtotal || 0),
    total: Number(order.total || 0),
    status: order.status,
  }
}

function slimNote(note: ReturnType<typeof mapNote>) {
  return {
    id: note.id,
    text: note.text,
    handled: note.handled,
    authorName: note.authorName,
    createdAt: note.createdAt,
  }
}

function slimHistory(event: ReturnType<typeof mapHistory>) {
  return {
    id: event.id,
    at: event.at,
    actorName: event.actorName,
    action: event.action,
    ...(event.from ? { from: event.from } : {}),
    ...(event.to ? { to: event.to } : {}),
  }
}

function localizeOrder(order: ReturnType<typeof mapOrder>, lang: Lang) {
  return {
    id: order.id,
    customer: order.customer,
    phone: order.phone,
    wilayaCode: order.wilayaCode,
    wilaya: localizedWilaya(order.wilayaCode, order.wilaya, lang),
    commune: localizedCommune(order.wilayaCode, order.commune, lang),
    delivery: order.delivery,
    note: order.note,
    clientIp: order.clientIp,
    forwardedFor: order.forwardedFor,
    userAgent: order.userAgent,
    consent: order.consent === true,
    status: order.status,
    subtotal: order.subtotal,
    packages: order.packages,
    total: order.total,
    date: order.date,
    createdAt: order.createdAt,
    items: order.items.map((item) => ({
      productId: item.productId,
      colorId: item.colorId,
      name: localize(item.name, lang),
      size: item.size,
      color: localize(item.color, lang),
      qty: item.qty,
      price: item.price,
      image: item.image || '',
      focus: item.focus || 'center',
    })),
    staffNotes: order.staffNotes.map(slimNote),
    history: order.history.map(slimHistory),
  }
}

async function loadLineProducts(supabaseAdmin: SupabaseAdmin, order: ReturnType<typeof mapOrder>) {
  const ids = [...new Set(order.items.map((item) => item.productId).filter(Boolean))]
  if (!ids.length) return [] as AdminProduct[]
  const { data, error } = await supabaseAdmin.from('products').select('*').in('id', ids)
  if (error) throw new Error(error.message || 'Could not load order products')
  return attachAdminColors(supabaseAdmin, (data || []) as ProductRow[])
}

function withItemImages(order: ReturnType<typeof mapOrder>, products: AdminProduct[]) {
  return {
    ...order,
    items: order.items.map((item) => {
      const product = findProduct(products, item)
      const color = findColor(product, item)
      return {
        ...item,
        image: color?.imageSmall || smallImageUrl(color?.image) || '',
        focus: color?.focus || 'center',
      }
    }),
  }
}

function slimOrderProduct(product: AdminProduct, lang: Lang) {
  return {
    id: product.id,
    name: localize(product.name, lang),
    price: product.price,
    available: product.available,
    mainColorId: product.mainColorId,
    packageCoeff: product.packageCoeff,
    sizes: product.sizes,
    colors: product.colors.map((color) => ({
      id: color.id,
      name: localize(color.name, lang),
      hex: color.hex,
      image: color.imageSmall || smallImageUrl(color.image),
      focus: color.focus,
    })),
  }
}

async function orderScreenPayload(supabaseAdmin: SupabaseAdmin, id: string, lang: Lang) {
  const order = await loadOrder(supabaseAdmin, id)
  if (!order) return null
  const [products, settings] = await Promise.all([loadLineProducts(supabaseAdmin, order), loadSettings(supabaseAdmin)])
  return {
    order: localizeOrder(withItemImages(order, products), lang),
    products: products.map((product) => slimOrderProduct(product, lang)),
    settings: {
      shopOpen: settings?.shopOpen !== false,
    },
  }
}

function localizedWilaya(code: unknown, fallback: unknown, lang: Lang) {
  const wilayas = (locations as { wilayas: Array<{ code: string; fr: string; en: string; ar: string }> }).wilayas
  const raw = String(code || '')
  const padded = /^\d{1,2}$/.test(raw) ? raw.padStart(2, '0') : raw
  const match = wilayas.find((wilaya) => wilaya.code === padded || wilaya.fr === String(fallback || ''))
  return match ? localize(match, lang) : String(fallback || '')
}

function localizedCommune(wilayaCode: unknown, fallback: unknown, lang: Lang) {
  const communes = (locations as { communes: Array<{ w: string; fr: string; en: string; ar: string }> }).communes
  const match = communes.find(
    (commune) => commune.w === String(wilayaCode || '') && (commune.fr === String(fallback || '') || commune.en === String(fallback || '') || commune.ar === String(fallback || '')),
  )
  return match ? localize(match, lang) : String(fallback || '')
}

function cleanSearch(value: unknown) {
  return String(value || '')
    .replace(/[%_,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isRangeError(error: { message?: string } | null) {
  return Boolean(error && String(error.message || '').toLowerCase().includes('range'))
}

function applyOrderFilters(query: any, body: Json) {
  const status = String(body.status || '').trim()
  if (status && status !== 'all') query = query.eq('status', status)
  const wilaya = String(body.wilaya || '').trim()
  if (wilaya && wilaya !== 'all') query = query.eq('wilaya_code', wilaya)
  const delivery = String(body.delivery || '').trim()
  if (delivery === 'home') query = query.eq('delivery', 'À domicile')
  if (delivery === 'desk') query = query.eq('delivery', 'Au bureau')
  const bounds = dateBounds(String(body.dateRange || 'all'))
  if (bounds) query = query.gte('created_at', bounds)
  const search = cleanSearch(body.query)
  if (search) {
    const phone = search.replace(/\D/g, '')
    const filters = [`id.ilike.%${search}%`, `customer.ilike.%${search}%`, `wilaya.ilike.%${search}%`, `commune.ilike.%${search}%`]
    if (phone.length >= 2) filters.push(`phone.ilike.%${phone}%`)
    if (search.includes('.') || search.includes(':')) {
      filters.push(`client_ip.ilike.%${search}%`, `forwarded_for.ilike.%${search}%`)
    }
    query = query.or(filters.join(','))
  }
  return query
}

async function countOrders(body: Json, supabaseAdmin: SupabaseAdmin) {
  const query = applyOrderFilters(supabaseAdmin.from('orders').select('id', { count: 'exact', head: true }), body)
  const { count, error } = await query
  return { count: Number(count || 0), error: error?.message || '' }
}

async function notePhoneOrderIds(body: Json, supabaseAdmin: SupabaseAdmin) {
  const search = cleanSearch(body.query)
  const phone = search.replace(/\D/g, '')
  if (!search || phone.length < 2) return [] as string[]
  const { data: phoneOrders } = await supabaseAdmin.from('orders').select('id').ilike('phone', `%${phone}%`)
  return ((phoneOrders || []) as Array<{ id: string }>).map((row) => row.id)
}

function applyNoteFilters(query: any, body: Json, phoneOrderIds: string[]) {
  const handled = String(body.handled || 'all')
  if (handled === 'open') query = query.eq('handled', false)
  if (handled === 'done') query = query.eq('handled', true)
  const author = String(body.author || '').trim()
  if (author && author !== 'all') query = query.eq('author_id', author)
  const search = cleanSearch(body.query)
  if (search) {
    query = query.or(`text.ilike.%${search}%,author_name.ilike.%${search}%,order_id.ilike.%${search}%`)
    if (phoneOrderIds.length) query = query.in('order_id', phoneOrderIds)
  }
  return query
}

async function countNotes(body: Json, supabaseAdmin: SupabaseAdmin) {
  const phoneOrderIds = await notePhoneOrderIds(body, supabaseAdmin)
  const query = applyNoteFilters(supabaseAdmin.from('order_notes').select('id', { count: 'exact', head: true }), body, phoneOrderIds)
  const { count, error } = await query
  return { count: Number(count || 0), error: error?.message || '' }
}

async function loadNoteAuthors(supabaseAdmin: SupabaseAdmin) {
  const { data } = await supabaseAdmin.from('order_notes').select('author_id, author_name')
  const seen = new Map<string, string>()
  for (const row of (data || []) as Array<{ author_id?: string; author_name?: string }>) {
    const id = String(row.author_id || '').trim()
    if (!id || seen.has(id)) continue
    seen.set(id, String(row.author_name || id))
  }
  return [...seen.entries()].map(([id, name]) => ({ id, name }))
}

function applyProductFilters(query: any, body: Json) {
  const availability = String(body.availability || 'all')
  if (availability === 'available') query = query.eq('available', true)
  if (availability === 'unavailable') query = query.eq('available', false)
  const category = String(body.category || '').trim()
  if (category && category !== 'all') {
    if (category === 'nouveautes') query = query.contains('flags', ['Nouveauté'])
    else query = query.eq('category_id', category)
  }
  const search = cleanSearch(body.query)
  if (search) query = query.or(`name->>fr.ilike.%${search}%,name->>en.ilike.%${search}%,name->>ar.ilike.%${search}%,blurb->>fr.ilike.%${search}%`)
  return query
}

async function countAdminProducts(body: Json, supabaseAdmin: SupabaseAdmin) {
  const query = applyProductFilters(supabaseAdmin.from('products').select('id', { count: 'exact', head: true }), body)
  const { count, error } = await query
  return { count: Number(count || 0), error: error?.message || '' }
}

function dateBounds(range: string) {
  if (!range || range === 'all') return ''
  const today = dateIsoFrom(new Date())
  const start = new Date(`${today}T00:00:00+01:00`)
  if (range === 'today') return start.toISOString()
  if (range === 'week') {
    start.setDate(start.getDate() - 6)
    return start.toISOString()
  }
  if (range === 'month') {
    start.setDate(start.getDate() - 29)
    return start.toISOString()
  }
  if (range === 'thisMonth') {
    const [year, month] = today.split('-')
    return new Date(`${year}-${month}-01T00:00:00+01:00`).toISOString()
  }
  return ''
}

async function loadCoverMap(supabaseAdmin: SupabaseAdmin, rows: ProductRow[]) {
  const covers = new Map<string, { image: string; focus: string }>()
  if (!rows.length) return covers
  const { data, error } = await supabaseAdmin
    .from('product_colors')
    .select('product_id, id, image, image_small, focus, sort_order')
    .in('product_id', rows.map((row) => row.id))
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message || 'Could not load product colors')
  const byProduct = new Map<string, ColorRow[]>()
  for (const color of (data || []) as ColorRow[]) {
    const list = byProduct.get(color.product_id) || []
    list.push(color)
    byProduct.set(color.product_id, list)
  }
  for (const row of rows) {
    const colors = byProduct.get(row.id) || []
    const chosen = colors.find((color) => color.id === row.main_color_id) || colors[0]
    covers.set(row.id, { image: smallImageUrl(chosen?.image, chosen?.image_small), focus: chosen?.focus || 'center' })
  }
  return covers
}

async function attachAdminColors(supabaseAdmin: SupabaseAdmin, rows: ProductRow[]) {
  if (!rows.length) return []
  const { data, error } = await supabaseAdmin
    .from('product_colors')
    .select('*')
    .in('product_id', rows.map((row) => row.id))
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message || 'Could not load product colors')
  const byProduct = new Map<string, ColorRow[]>()
  for (const color of (data || []) as ColorRow[]) {
    const list = byProduct.get(color.product_id) || []
    list.push(color)
    byProduct.set(color.product_id, list)
  }
  return rows.map((row) => mapProduct(row, byProduct.get(row.id) || []))
}

async function categoryProductCounts(supabaseAdmin: SupabaseAdmin, ids: string[]) {
  const counts = new Map<string, number>()
  if (!ids.length) return counts
  const { data, error } = await supabaseAdmin.from('products').select('id, category_id, flags')
  if (error) throw new Error(error.message || 'Could not count category products')
  for (const id of ids) counts.set(id, 0)
  for (const row of (data || []) as Array<{ category_id: string; flags: string[] | null }>) {
    if (counts.has(row.category_id)) counts.set(row.category_id, (counts.get(row.category_id) || 0) + 1)
    const flags = Array.isArray(row.flags) ? row.flags : []
    if (counts.has('nouveautes') && flags.includes('Nouveauté')) {
      counts.set('nouveautes', (counts.get('nouveautes') || 0) + 1)
    }
  }
  return counts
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
    clientIp: row.client_ip || '',
    forwardedFor: row.forwarded_for || '',
    userAgent: row.user_agent || '',
    consent: row.consent === true,
    status: row.status,
    subtotal: Number(row.subtotal || 0),
    packages: Number(row.packages || 1),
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
        image: '',
        focus: 'center',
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
    from: extra.from,
    to: extra.to,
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
      imageSmall: smallImageUrl(color.image, color.image_small),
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
    imageSmall: smallImageUrl(row.image, row.image_small),
  }
}

function mapSettings(row: SettingsRow): AdminSettings {
  return {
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
