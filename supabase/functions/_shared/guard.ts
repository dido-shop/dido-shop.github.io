type Json = Record<string, unknown>

type SupabaseAdmin = {
  from: (table: string) => any
  rpc: (fn: string, args?: Record<string, unknown>) => any
}

export type RequestMeta = {
  clientIp: string
  forwardedFor: string
  userAgent: string
}

const MAX_NAME = 80
const MAX_NOTE = 400
export const MAX_LINE_QTY = 10
export const MAX_ORDER_PIECES = 24

export function readRequestMeta(req: Request): RequestMeta {
  const forwardedFor = trimHeader(req.headers.get('x-forwarded-for'), 300)
  const clientIp =
    firstIp(req.headers.get('cf-connecting-ip')) ||
    firstIp(req.headers.get('x-real-ip')) ||
    firstIp(forwardedFor) ||
    firstIp(req.headers.get('x-client-ip'))
  return {
    clientIp,
    forwardedFor,
    userAgent: trimHeader(req.headers.get('user-agent'), 240),
  }
}

export function cleanCustomerName(value: unknown) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function customerNameError(name: string) {
  if (name.length < 2 || name.length > MAX_NAME) return 'Invalid customer name'
  if (!/\p{L}/u.test(name)) return 'Invalid customer name'
  if ((name.match(/\d/g) || []).length > 4) return 'Invalid customer name'
  if (/(.)\1{5,}/u.test(name)) return 'Invalid customer name'
  if (/https?:|www\./i.test(name)) return 'Invalid customer name'
  return ''
}

export function noteError(note: string) {
  if (note.length > MAX_NOTE) return 'Note is too long'
  return ''
}

export function honeypotFilled(body: Json) {
  return String(body.website ?? body.company ?? '').trim() !== ''
}

export function consentGiven(body: Json) {
  return body.consent === true || body.consent === 'true'
}

export function formTimingError(body: Json) {
  const started = Number(body.startedAt)
  if (!Number.isFinite(started) || started <= 0) return 'Order could not be accepted'
  const elapsed = Date.now() - started
  if (elapsed < -2 * 60 * 1000 || elapsed > 6 * 60 * 60 * 1000) return 'Order could not be accepted'
  if (elapsed >= 0 && elapsed < 2500) return 'Order could not be accepted'
  return ''
}

export async function allowRate(supabaseAdmin: SupabaseAdmin, bucket: string, windowSeconds: number, max: number) {
  const { data, error } = await supabaseAdmin.rpc('touch_rate_limit', {
    p_bucket: bucket,
    p_window_seconds: windowSeconds,
    p_max: max,
  })
  if (error) throw new Error(error.message || 'Could not check rate limit')
  return data !== false
}

export async function orderAbuseError(
  supabaseAdmin: SupabaseAdmin,
  phone: string,
  meta: RequestMeta,
) {
  if (meta.clientIp) {
    const shortOk = await allowRate(supabaseAdmin, `order-ip-10m:${meta.clientIp}`, 10 * 60, 8)
    const dayOk = await allowRate(supabaseAdmin, `order-ip-day:${meta.clientIp}`, 24 * 60 * 60, 20)
    if (!shortOk || !dayOk) return 'Too many requests'
  }

  const phoneOk = await allowRate(supabaseAdmin, `order-phone-10m:${phone}`, 10 * 60, 10)
  if (!phoneOk) return 'Too many requests'

  const since = new Date(Date.now() - 20 * 1000).toISOString()
  const { data: recent, error: recentError } = await supabaseAdmin
    .from('orders')
    .select('id')
    .eq('phone', phone)
    .gte('created_at', since)
    .limit(1)
  if (recentError) throw new Error(recentError.message || 'Could not check recent orders')
  if (recent && recent.length) return 'Please wait before placing another order'

  const { count, error: openError } = await supabaseAdmin
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('phone', phone)
    .eq('status', 'Nouvelle')
  if (openError) throw new Error(openError.message || 'Could not check open orders')
  if (Number(count || 0) >= 8) return 'Too many open orders'
  return ''
}

function trimHeader(value: string | null, max: number) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function firstIp(value: string | null) {
  const raw = String(value || '')
    .split(',')[0]
    .trim()
    .replace(/^\[|\]$/g, '')
  if (!raw || raw.length > 64) return ''
  if (!/^[0-9a-fA-F:.]+$/.test(raw)) return ''
  return raw
}
