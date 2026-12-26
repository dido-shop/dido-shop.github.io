import { CODES, fail, ok, pagePayload } from './envelope.ts'
import { smallImageUrl } from './images.ts'
import { asI18n, localize, pageRange, readLang, readPage, type I18n, type Lang } from './lang.ts'
import locations from './locations.json' with { type: 'json' }
import {
  cleanCustomerName,
  consentGiven,
  customerNameError,
  formTimingError,
  honeypotFilled,
  MAX_LINE_QTY,
  MAX_ORDER_PIECES,
  noteError,
  orderAbuseError,
  readRequestMeta,
} from './guard.ts'
import { notifyStaff } from './push.ts'

type Json = Record<string, unknown>
type Coeff = { num: number; den: number }

const SHOP_PRODUCT_PAGE = 12
const SHOP_CATEGORY_PAGE = 12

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

type ShopProduct = {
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

type ShopCategory = {
  id: string
  name: I18n
  detail: I18n
  image: string
  imageSmall: string
}

type ShopSettings = {
  hours: I18n
  heroKicker: I18n
  heroTitle: I18n
  heroSeason: I18n
  heroText: I18n
  shopOpen: boolean
}

type OrderItemInput = {
  productId?: unknown
  colorId?: unknown
  size?: unknown
  qty?: unknown
}

type Wilaya = { code: string; fr: string; en: string; ar: string }
type Commune = { w: string; fr: string; en: string; ar: string }

const WILAYAS = (locations as { wilayas: Wilaya[] }).wilayas
const COMMUNES = (locations as { communes: Commune[] }).communes

export async function handleShop(action: string, body: Json, supabaseAdmin: SupabaseAdmin, req: Request) {
  const payload = body && typeof body === 'object' ? body : {}
  const lang = readLang(payload.lang)
  try {
    switch (action) {
      case 'shop.home':
        return await shopHome(supabaseAdmin, lang)
      case 'shop.products':
        return await shopProducts(payload, supabaseAdmin, lang)
      case 'shop.categories':
        return await shopCategories(payload, supabaseAdmin, lang)
      case 'shop.product':
        return await shopProduct(payload, supabaseAdmin, lang)
      case 'shop.cart':
        return await shopCart(payload, supabaseAdmin, lang)
      case 'shop.settings':
        return await shopSettings(supabaseAdmin, lang)
      case 'shop.order.create':
        return await shopOrderCreate(payload, supabaseAdmin, req)
      case 'shop.order.receipt':
        return await shopOrderReceipt(payload, supabaseAdmin, lang)
      default:
        return fail(CODES.notFound, 'Unknown action', 404)
    }
  } catch {
    return fail(CODES.server, 'Server error', 500)
  }
}

async function shopHome(supabaseAdmin: SupabaseAdmin, lang: Lang) {
  const [settings, categories, availableMeta] = await Promise.all([
    loadSettings(supabaseAdmin),
    loadCategories(supabaseAdmin),
    loadAvailableMeta(supabaseAdmin),
  ])
  if (!settings) return fail(CODES.server, 'Settings not found', 500)

  const featured = await loadProductsByIds(
    supabaseAdmin,
    featuredProductIds(availableMeta),
  )
  const listedCategories = shopCategoriesFromMeta(categories, availableMeta)

  return ok({
    hero_section: {
      kicker: localize(settings.heroKicker, lang),
      title: localize(settings.heroTitle, lang),
      season: localize(settings.heroSeason, lang),
      text: localize(settings.heroText, lang),
    },
    products: {
      products: featured.map((product) => slimProduct(product, lang)),
      Item_count: availableMeta.length,
    },
    categories: {
      categories: listedCategories.slice(0, 4).map((category) => slimCategory(category, lang)),
      Item_count: listedCategories.length,
    },
    shop_open: settings.shopOpen,
    hours: localize(settings.hours, lang),
  })
}

async function shopProducts(body: Json, supabaseAdmin: SupabaseAdmin, lang: Lang) {
  const category = typeof body.category === 'string' ? body.category.trim() : ''
  const page = readPage(body.page)
  const query = typeof body.query === 'string' ? body.query : ''
  const sort = typeof body.sort === 'string' ? body.sort : ''
  const [{ products, count }, categories, availableMeta] = await Promise.all([
    loadAvailableProducts(supabaseAdmin, category, page, SHOP_PRODUCT_PAGE, query, sort),
    loadCategories(supabaseAdmin),
    loadAvailableMeta(supabaseAdmin),
  ])
  const listed = shopCategoriesFromMeta(categories, availableMeta)
  return ok({
    ...pagePayload('products', products.map((product) => slimProduct(product, lang)), count, page, SHOP_PRODUCT_PAGE),
    categories: listed.map((item) => ({ id: item.id, name: localize(item.name, lang) })),
  })
}

async function shopCategories(body: Json, supabaseAdmin: SupabaseAdmin, lang: Lang) {
  const page = readPage(body.page)
  const [categories, availableMeta] = await Promise.all([
    loadCategories(supabaseAdmin),
    loadAvailableMeta(supabaseAdmin),
  ])
  const listed = shopCategoriesFromMeta(categories, availableMeta)
  const start = (page - 1) * SHOP_CATEGORY_PAGE
  const rows = listed.slice(start, start + SHOP_CATEGORY_PAGE).map((category) => slimCategory(category, lang))
  return ok(pagePayload('categories', rows, listed.length, page, SHOP_CATEGORY_PAGE))
}

async function shopProduct(body: Json, supabaseAdmin: SupabaseAdmin, lang: Lang) {
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!id) return fail(CODES.validation, 'Missing product id')

  const [product, settings] = await Promise.all([loadProduct(supabaseAdmin, id), loadSettings(supabaseAdmin)])
  if (!product) return fail(CODES.notFound, 'Product not found', 404)
  if (!settings) return fail(CODES.server, 'Settings not found', 500)

  const related = await loadRelatedProducts(supabaseAdmin, product)
  return ok({
    product: detailProduct(product, lang),
    related: related.map((item) => slimProduct(item, lang)),
    shop_open: settings.shopOpen,
  })
}

async function shopCart(body: Json, supabaseAdmin: SupabaseAdmin, lang: Lang) {
  const ids = Array.isArray(body.productIds)
    ? [...new Set(body.productIds.map((id) => String(id || '').trim()).filter(Boolean))]
    : []
  const products = await loadProductsByIds(supabaseAdmin, ids)
  return ok({
    products: products.map((product) => slimProduct(product, lang)),
  })
}

async function shopSettings(supabaseAdmin: SupabaseAdmin, lang: Lang) {
  const settings = await loadSettings(supabaseAdmin)
  if (!settings) return fail(CODES.server, 'Settings not found', 500)
  return ok({
    settings: {
      hours: localize(settings.hours, lang),
      shopOpen: settings.shopOpen,
    },
  })
}

async function shopOrderCreate(body: Json, supabaseAdmin: SupabaseAdmin, req: Request) {
  const settings = await loadSettings(supabaseAdmin)
  if (!settings) return fail(CODES.server, 'Settings not found', 500)
  if (!settings.shopOpen) return fail(CODES.validation, 'Shop is closed')

  if (honeypotFilled(body) || formTimingError(body)) return fail(CODES.validation, 'Order could not be accepted')
  if (!consentGiven(body)) return fail(CODES.validation, 'Consent is required')

  const itemsInput = Array.isArray(body.items) ? (body.items as OrderItemInput[]) : []
  if (itemsInput.length === 0) return fail(CODES.validation, 'Cart is empty')

  const customer = cleanCustomerName(body.customer ?? body.name)
  if (!customer) return fail(CODES.validation, 'Missing customer name')
  const nameProblem = customerNameError(customer)
  if (nameProblem) return fail(CODES.validation, nameProblem)

  const phone = normalizeDzPhone(body.phone)
  if (!isDzPhone(phone)) return fail(CODES.validation, 'Invalid phone')

  const meta = readRequestMeta(req)
  const abuse = await orderAbuseError(supabaseAdmin, phone, meta)
  if (abuse) return fail(CODES.conflict, abuse, 429)

  const wilaya = resolveWilaya(body.wilayaCode ?? body.wilaya)
  const communeValue = String(body.commune ?? '').trim()
  if (!wilaya || !communeValue) return fail(CODES.validation, 'Missing wilaya or commune')
  const commune = resolveCommune(wilaya.code, communeValue)
  if (!commune) return fail(CODES.validation, 'Missing wilaya or commune')

  const delivery = resolveDelivery(body.delivery)
  if (!delivery) return fail(CODES.validation, 'Invalid delivery mode')

  const productIds = [...new Set(itemsInput.map((item) => String(item.productId ?? '').trim()).filter(Boolean))]
  const products = await loadProductsByIds(supabaseAdmin, productIds)
  const byId = new Map(products.map((product) => [product.id, product]))
  const lines: Array<{
    product: ShopProduct
    colorId: string
    color: I18n
    size: string
    qty: number
    price: number
  }> = []

  for (const raw of itemsInput) {
    const productId = String(raw.productId ?? '').trim()
    const product = byId.get(productId)
    if (!product) return fail(CODES.validation, 'Unavailable product')
    if (!product.available) return fail(CODES.validation, 'Unavailable product')

    const qty = Number(raw.qty)
    if (!Number.isInteger(qty) || qty <= 0) return fail(CODES.validation, 'Invalid quantity')
    if (qty > MAX_LINE_QTY) return fail(CODES.validation, 'Quantity is too high')

    const size = String(raw.size ?? '').trim()
    if (!size || (product.sizes.length > 0 && !product.sizes.includes(size))) {
      return fail(CODES.validation, 'Invalid size')
    }

    const requestedColorId = String(raw.colorId ?? '').trim()
    const color =
      product.colors.find((item) => item.id === requestedColorId) ||
      (!requestedColorId
        ? product.colors.find((item) => item.id === product.mainColorId) || product.colors[0]
        : null)
    if (!color && product.colors.length > 0) return fail(CODES.validation, 'Invalid color')

    lines.push({
      product,
      colorId: color?.id || requestedColorId,
      color: color?.name || emptyI18n(),
      size,
      qty,
      price: product.price,
    })
  }

  const pieces = lines.reduce((sum, line) => sum + line.qty, 0)
  if (pieces > MAX_ORDER_PIECES) return fail(CODES.validation, 'Quantity is too high')

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
  const packages = packageCount(lines)
  const note = String(body.note ?? '').trim()
  const noteProblem = noteError(note)
  if (noteProblem) return fail(CODES.validation, noteProblem)
  const createdAt = new Date()

  const historyAt = createdAt.toISOString()
  const { data: createdId, error: createError } = await supabaseAdmin.rpc('create_shop_order', {
    p_customer: customer,
    p_phone: phone,
    p_wilaya_code: wilaya.code,
    p_wilaya: cleanName(wilaya.fr),
    p_commune: cleanName(commune.fr),
    p_delivery: delivery,
    p_note: note,
    p_subtotal: subtotal,
    p_packages: packages,
    p_delivery_price: 0,
    p_total: subtotal,
    p_created_at: historyAt,
    p_client_ip: meta.clientIp,
    p_forwarded_for: meta.forwardedFor,
    p_user_agent: meta.userAgent,
    p_consent: true,
    p_items: lines.map((line) => ({
      product_id: line.product.id,
      color_id: line.colorId || null,
      name: line.product.name,
      size: line.size,
      color: line.color,
      qty: line.qty,
      price: line.price,
    })),
  })
  if (createError || !createdId) {
    return fail(CODES.server, createError?.message || 'Could not create order', 500)
  }
  const orderId = String(createdId)

  try {
    await notifyStaff(supabaseAdmin, 'order', {
      title: `Nouvelle commande ${orderId}`,
      body: `${customer} · ${wilaya.fr}`,
      url: `./#/admin/commandes/${orderId}`,
    })
  } catch {
    /* order is already saved */
  }

  return ok({
    id: orderId,
    status: 'Nouvelle',
    subtotal,
    packages,
    items: lines.map((line) => ({
      productId: line.product.id,
      colorId: line.colorId,
      size: line.size,
      qty: line.qty,
      price: line.price,
    })),
  })
}

async function shopOrderReceipt(body: Json, supabaseAdmin: SupabaseAdmin, lang: Lang) {
  const id = String(body.id ?? '').trim()
  const phone = normalizeDzPhone(body.phone)
  if (!id || !isDzPhone(phone)) return fail(CODES.validation, 'Order id and phone are required')

  const { data, error } = await supabaseAdmin.from('orders').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message || 'Could not load order')
  if (!data || normalizeDzPhone(data.phone) !== phone) return fail(CODES.notFound, 'Order not found', 404)

  const { data: items, error: itemError } = await supabaseAdmin
    .from('order_items')
    .select('*')
    .eq('order_id', id)
    .order('sort_order', { ascending: true })
  if (itemError) throw new Error(itemError.message || 'Could not load order items')

  const wilaya = resolveWilaya(data.wilaya_code || data.wilaya)
  const commune = resolveCommune(String(data.wilaya_code || ''), String(data.commune || ''))
  return ok({
    order: confirmationOrder({
      id: data.id,
      customer: data.customer,
      phone: data.phone,
      wilayaCode: data.wilaya_code || '',
      wilaya: wilaya ? localize(wilaya, lang) : data.wilaya,
      commune: commune ? localize(commune, lang) : data.commune,
      delivery: data.delivery,
      note: data.note || '',
      items: ((items || []) as Array<Record<string, unknown>>).map((item) => ({
        productId: String(item.product_id || ''),
        colorId: String(item.color_id || ''),
        name: localize(item.name, lang),
        size: String(item.size || ''),
        color: localize(item.color, lang),
        qty: Number(item.qty || 0),
        price: Number(item.price || 0),
      })),
      subtotal: Number(data.subtotal || 0),
      packages: Number(data.packages || 1),
      status: data.status,
      date: data.created_at ? dateIsoFrom(new Date(data.created_at)) : '',
    }),
  })
}

function confirmationOrder(order: Record<string, unknown>) {
  return order
}

async function loadSettings(supabaseAdmin: SupabaseAdmin): Promise<ShopSettings | null> {
  const { data, error } = await supabaseAdmin.from('settings').select('*').eq('id', 1).maybeSingle()
  if (error) throw new Error(error.message || 'Could not load settings')
  if (!data) return null
  return mapSettings(data as SettingsRow)
}

async function loadCategories(supabaseAdmin: SupabaseAdmin): Promise<ShopCategory[]> {
  const { data, error } = await supabaseAdmin
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw new Error(error.message || 'Could not load categories')
  return ((data || []) as CategoryRow[]).map(mapCategory)
}

type AvailableMeta = {
  id: string
  category: string
  flags: string[]
}

async function loadAvailableMeta(supabaseAdmin: SupabaseAdmin): Promise<AvailableMeta[]> {
  const { data, error } = await supabaseAdmin
    .from('products')
    .select('id, category_id, flags')
    .eq('available', true)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw new Error(error.message || 'Could not load products')
  return ((data || []) as Array<{ id: string; category_id: string; flags: string[] | null }>).map((row) => ({
    id: row.id,
    category: row.category_id,
    flags: Array.isArray(row.flags) ? row.flags.filter(Boolean) : [],
  }))
}

function featuredProductIds(products: AvailableMeta[]) {
  const rank = (product: AvailableMeta) => {
    if (product.flags.includes('Best-seller')) return 0
    if (product.flags.includes('Nouveauté')) return 1
    return 2
  }
  return [...products].sort((left, right) => rank(left) - rank(right)).slice(0, 4).map((product) => product.id)
}

function cleanShopSearch(value: string) {
  return value.replace(/[%_,]/g, ' ').replace(/\s+/g, ' ').trim()
}

async function loadAvailableProducts(
  supabaseAdmin: SupabaseAdmin,
  categoryId: string,
  page: number,
  pageSize: number,
  search = '',
  sort = '',
): Promise<{ products: ShopProduct[]; count: number }> {
  const { from, to } = pageRange(page, pageSize)
  const needle = cleanShopSearch(search)
  let query = supabaseAdmin
    .from('products')
    .select('*', { count: 'exact' })
    .eq('available', true)
  if (sort === 'prix-asc') query = query.order('price', { ascending: true }).order('id', { ascending: true })
  else if (sort === 'prix-desc') query = query.order('price', { ascending: false }).order('id', { ascending: true })
  else if (sort === 'nom') query = query.order('name->>fr', { ascending: true }).order('id', { ascending: true })
  else query = query.order('sort_order', { ascending: true }).order('id', { ascending: true })
  query = query.range(from, to)
  if (categoryId && categoryId !== 'tous') {
    if (categoryId === 'nouveautes') query = query.contains('flags', ['Nouveauté'])
    else query = query.eq('category_id', categoryId)
  }
  if (needle) {
    query = query.or(`name->>fr.ilike.%${needle}%,name->>en.ilike.%${needle}%,name->>ar.ilike.%${needle}%,blurb->>fr.ilike.%${needle}%`)
  }
  const { data, error, count } = await query
  if (error) {
    if (String(error.message || '').toLowerCase().includes('range')) {
      let countQuery = supabaseAdmin.from('products').select('id', { count: 'exact', head: true }).eq('available', true)
      if (categoryId && categoryId !== 'tous') {
        if (categoryId === 'nouveautes') countQuery = countQuery.contains('flags', ['Nouveauté'])
        else countQuery = countQuery.eq('category_id', categoryId)
      }
      if (needle) {
        countQuery = countQuery.or(`name->>fr.ilike.%${needle}%,name->>en.ilike.%${needle}%,name->>ar.ilike.%${needle}%,blurb->>fr.ilike.%${needle}%`)
      }
      const counted = await countQuery
      if (counted.error) throw new Error(counted.error.message || 'Could not load products')
      return { products: [], count: Number(counted.count || 0) }
    }
    throw new Error(error.message || 'Could not load products')
  }
  return {
    products: await attachColors(supabaseAdmin, (data || []) as ProductRow[]),
    count: Number(count || 0),
  }
}

async function loadRelatedProducts(supabaseAdmin: SupabaseAdmin, product: ShopProduct): Promise<ShopProduct[]> {
  const { data, error } = await supabaseAdmin
    .from('products')
    .select('*')
    .eq('available', true)
    .eq('category_id', product.category)
    .neq('id', product.id)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
    .limit(4)
  if (error) throw new Error(error.message || 'Could not load products')
  return attachColors(supabaseAdmin, (data || []) as ProductRow[])
}

async function loadProductsByIds(supabaseAdmin: SupabaseAdmin, ids: string[]): Promise<ShopProduct[]> {
  if (!ids.length) return []
  const { data, error } = await supabaseAdmin.from('products').select('*').in('id', ids)
  if (error) throw new Error(error.message || 'Could not load products')
  const rows = (data || []) as ProductRow[]
  const byId = new Map(rows.map((row) => [row.id, row]))
  const ordered = ids.map((id) => byId.get(id)).filter((row): row is ProductRow => Boolean(row))
  return attachColors(supabaseAdmin, ordered)
}

async function loadProduct(supabaseAdmin: SupabaseAdmin, id: string): Promise<ShopProduct | null> {
  const { data, error } = await supabaseAdmin.from('products').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message || 'Could not load product')
  if (!data) return null
  const [product] = await attachColors(supabaseAdmin, [data as ProductRow])
  return product || null
}

async function attachColors(supabaseAdmin: SupabaseAdmin, rows: ProductRow[]): Promise<ShopProduct[]> {
  if (!rows.length) return []
  const { data, error } = await supabaseAdmin
    .from('product_colors')
    .select('*')
    .in('product_id', rows.map((row) => row.id))
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw new Error(error.message || 'Could not load product colors')

  const colorsByProduct = new Map<string, ColorRow[]>()
  for (const color of (data || []) as ColorRow[]) {
    const list = colorsByProduct.get(color.product_id) || []
    list.push(color)
    colorsByProduct.set(color.product_id, list)
  }
  return rows.map((row) => mapProduct(row, colorsByProduct.get(row.id) || []))
}

function mapSettings(row: SettingsRow): ShopSettings {
  return {
    hours: asI18n(row.hours),
    heroKicker: asI18n(row.hero_kicker),
    heroTitle: asI18n(row.hero_title),
    heroSeason: asI18n(row.hero_season),
    heroText: asI18n(row.hero_text),
    shopOpen: row.shop_open !== false,
  }
}

function mapCategory(row: CategoryRow): ShopCategory {
  return {
    id: row.id,
    name: asI18n(row.name),
    detail: asI18n(row.detail),
    image: row.image || '',
    imageSmall: smallImageUrl(row.image, row.image_small),
  }
}

function mapProduct(row: ProductRow, colors: ColorRow[]): ShopProduct {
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
  const mainColorId = row.main_color_id || mappedColors[0]?.id || ''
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
    mainColorId,
    material: asI18n(row.material),
    cut: asI18n(row.cut),
    care: asI18n(row.care),
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    colors: mappedColors,
  }
}

function slimCategory(category: ShopCategory, lang: Lang) {
  return {
    id: category.id,
    name: localize(category.name, lang),
    detail: localize(category.detail, lang),
    image: category.imageSmall || category.image,
  }
}

function slimProduct(product: ShopProduct, lang: Lang) {
  return {
    id: product.id,
    name: localize(product.name, lang),
    blurb: localize(product.blurb, lang),
    price: product.price,
    flags: product.flags,
    available: product.available,
    category: product.category,
    mainColorId: product.mainColorId,
    packageCoeff: product.packageCoeff,
    sizes: product.sizes,
    colors: product.colors.map((color) => ({
      id: color.id,
      name: localize(color.name, lang),
      hex: color.hex,
      image: color.imageSmall || color.image,
      focus: color.focus,
    })),
  }
}

function detailProduct(product: ShopProduct, lang: Lang) {
  return {
    ...slimProduct(product, lang),
    colors: product.colors.map((color) => ({
      id: color.id,
      name: localize(color.name, lang),
      hex: color.hex,
      image: color.image,
      focus: color.focus,
    })),
    description: localize(product.description, lang),
    material: localize(product.material, lang),
    cut: localize(product.cut, lang),
    care: localize(product.care, lang),
  }
}

function shopCategoriesFromMeta(categories: ShopCategory[], products: AvailableMeta[]) {
  return categories.filter((category) => {
    if (category.id === 'nouveautes') {
      return products.some((product) => product.flags.includes('Nouveauté'))
    }
    return products.some((product) => product.category === category.id)
  })
}

function packageCount(lines: Array<{ qty: number; product: ShopProduct }>) {
  if (!lines.length) return 0
  const load = lines.reduce((sum, line) => {
    const coeff = normalizeCoeff(line.product.packageCoeff)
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

function emptyI18n(): I18n {
  return { fr: '', en: '', ar: '' }
}

function normalizeDzPhone(value: unknown) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('213') && digits.length === 12) return `0${digits.slice(3)}`
  if (digits.startsWith('00213') && digits.length === 14) return `0${digits.slice(5)}`
  return digits
}

function isDzPhone(value: unknown) {
  return /^0[567]\d{8}$/.test(normalizeDzPhone(value))
}

function resolveDelivery(value: unknown) {
  if (value == null || value === '') return 'À domicile'
  if (value === 'Au bureau' || value === 'desk') return 'Au bureau'
  if (value === 'À domicile' || value === 'home') return 'À domicile'
  return null
}

function resolveWilaya(value: unknown) {
  const raw = String(value ?? '').trim()
  if (!raw) return null
  const padded = /^\d{1,2}$/.test(raw) ? raw.padStart(2, '0') : raw
  const needle = foldName(raw)
  return (
    WILAYAS.find((wilaya) => wilaya.code === raw || wilaya.code === padded) ||
    WILAYAS.find(
      (wilaya) =>
        wilaya.fr === raw ||
        wilaya.en === raw ||
        wilaya.ar === raw ||
        foldName(wilaya.fr) === needle ||
        foldName(wilaya.en) === needle,
    ) ||
    null
  )
}

function resolveCommune(wilayaCode: string, name: string) {
  const needle = foldName(name)
  return (
    COMMUNES.find((commune) => commune.w === wilayaCode && commune.fr === name) ||
    COMMUNES.find((commune) => commune.w === wilayaCode && commune.en === name) ||
    COMMUNES.find((commune) => commune.w === wilayaCode && commune.ar === name) ||
    COMMUNES.find(
      (commune) =>
        commune.w === wilayaCode &&
        (foldName(commune.fr) === needle || foldName(commune.en) === needle || foldName(commune.ar) === needle),
    ) ||
    null
  )
}

function foldName(value: string) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanName(value: string) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
}

function dateIsoFrom(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Algiers',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

