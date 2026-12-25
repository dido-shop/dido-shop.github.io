import { CODES, fail, listPayload, ok } from './envelope.ts'
import locations from './locations.json' with { type: 'json' }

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
  colors: Array<{ id: string; name: I18n; hex: string; image: string; focus: string }>
}

type ShopCategory = {
  id: string
  name: I18n
  detail: I18n
  image: string
}

type ShopSettings = {
  homePrice: number
  deskPrice: number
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

export async function handleShop(action: string, body: Json, supabaseAdmin: SupabaseAdmin) {
  const payload = body && typeof body === 'object' ? body : {}
  try {
    switch (action) {
      case 'shop.home':
        return await shopHome(supabaseAdmin)
      case 'shop.catalog':
        return await shopCatalog(payload, supabaseAdmin)
      case 'shop.product':
        return await shopProduct(payload, supabaseAdmin)
      case 'shop.settings':
        return await shopSettings(supabaseAdmin)
      case 'shop.order.create':
        return await shopOrderCreate(payload, supabaseAdmin)
      default:
        return fail(CODES.notFound, 'Unknown action', 404)
    }
  } catch {
    return fail(CODES.server, 'Server error', 500)
  }
}

async function shopHome(supabaseAdmin: SupabaseAdmin) {
  const [settings, categories, availableMeta] = await Promise.all([
    loadSettings(supabaseAdmin),
    loadCategories(supabaseAdmin),
    loadAvailableMeta(supabaseAdmin),
  ])
  if (!settings) return fail(CODES.server, 'Settings not found', 500)

  const featured = await loadProductsByIds(
    supabaseAdmin,
    availableMeta.slice(0, 8).map((product) => product.id),
  )
  const listedCategories = shopCategoriesFromMeta(categories, availableMeta)

  return ok({
    hero_section: {
      kicker: settings.heroKicker,
      title: settings.heroTitle,
      season: settings.heroSeason,
      text: settings.heroText,
    },
    products: listPayload('products', featured, availableMeta.length),
    categories: listPayload('categories', listedCategories, listedCategories.length),
    delivery_prices: {
      home: settings.homePrice,
      desk: settings.deskPrice,
    },
    shop_open: settings.shopOpen,
    hours: settings.hours,
  })
}

async function shopCatalog(body: Json, supabaseAdmin: SupabaseAdmin) {
  const category = typeof body.category === 'string' ? body.category.trim() : ''
  const [categories, availableMeta, settings, products] = await Promise.all([
    loadCategories(supabaseAdmin),
    loadAvailableMeta(supabaseAdmin),
    loadSettings(supabaseAdmin),
    loadAvailableProducts(supabaseAdmin, category),
  ])
  if (!settings) return fail(CODES.server, 'Settings not found', 500)
  const listedCategories = shopCategoriesFromMeta(categories, availableMeta)

  return ok({
    ...listPayload('products', products, products.length),
    categories: listPayload('categories', listedCategories, listedCategories.length),
    settings,
  })
}

async function shopProduct(body: Json, supabaseAdmin: SupabaseAdmin) {
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!id) return fail(CODES.validation, 'Missing product id')

  const product = await loadProduct(supabaseAdmin, id)
  if (!product) return fail(CODES.notFound, 'Product not found', 404)
  return ok({ product })
}

async function shopSettings(supabaseAdmin: SupabaseAdmin) {
  const settings = await loadSettings(supabaseAdmin)
  if (!settings) return fail(CODES.server, 'Settings not found', 500)
  return ok({ settings })
}

async function shopOrderCreate(body: Json, supabaseAdmin: SupabaseAdmin) {
  const settings = await loadSettings(supabaseAdmin)
  if (!settings) return fail(CODES.server, 'Settings not found', 500)
  if (!settings.shopOpen) return fail(CODES.validation, 'Shop is closed')

  const itemsInput = Array.isArray(body.items) ? (body.items as OrderItemInput[]) : []
  if (itemsInput.length === 0) return fail(CODES.validation, 'Cart is empty')

  const customer = String(body.customer ?? body.name ?? '').trim()
  if (!customer) return fail(CODES.validation, 'Missing customer name')

  const phone = normalizeDzPhone(body.phone)
  if (!isDzPhone(phone)) return fail(CODES.validation, 'Invalid phone')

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

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
  const packages = packageCount(lines)
  const unitPrice = delivery === 'Au bureau' ? settings.deskPrice : settings.homePrice
  const deliveryPrice = packages * unitPrice
  const total = subtotal + deliveryPrice
  const note = String(body.note ?? '').trim()
  const createdAt = new Date()
  const dateIso = dateIsoFrom(createdAt)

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
    p_delivery_price: deliveryPrice,
    p_total: total,
    p_created_at: historyAt,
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
  const historyId = `evt-created-${orderId}`

  return ok({
    order: {
      id: orderId,
      customer,
      phone,
      wilayaCode: wilaya.code,
      wilaya: cleanName(wilaya.fr),
      commune: cleanName(commune.fr),
      delivery,
      note,
      items: lines.map((line) => ({
        productId: line.product.id,
        colorId: line.colorId,
        name: line.product.name,
        size: line.size,
        color: line.color,
        qty: line.qty,
        price: line.price,
      })),
      subtotal,
      packages,
      deliveryPrice,
      total,
      status: 'Nouvelle',
      date: dateIso,
      dateIso,
      staffNotes: [],
      history: [
        {
          id: historyId,
          at: historyAt,
          actorId: 'shop',
          actorName: 'Boutique',
          actorRole: 'shop',
          action: 'created',
        },
      ],
    },
  })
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

async function loadAvailableProducts(supabaseAdmin: SupabaseAdmin, categoryId: string): Promise<ShopProduct[]> {
  let query = supabaseAdmin
    .from('products')
    .select('*')
    .eq('available', true)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true })
  if (categoryId && categoryId !== 'tous') {
    if (categoryId === 'nouveautes') query = query.contains('flags', ['Nouveauté'])
    else query = query.eq('category_id', categoryId)
  }
  const { data, error } = await query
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

function mapCategory(row: CategoryRow): ShopCategory {
  return {
    id: row.id,
    name: asI18n(row.name),
    detail: asI18n(row.detail),
    image: row.image || '',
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
  const needle = foldName(raw)
  return (
    WILAYAS.find((wilaya) => wilaya.code === raw) ||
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
        (foldName(commune.fr) === needle || foldName(commune.en) === needle),
    ) ||
    null
  )
}

function foldName(value: string) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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

