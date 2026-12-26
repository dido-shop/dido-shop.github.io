import { buildPushPayload } from 'npm:@block65/webcrypto-web-push@2.0.0'

type SupabaseAdmin = {
  from: (table: string) => any
}

type StaffPushRow = {
  id: string
  role: string
  active: boolean
  last_login_at: string | null
}

type SubscriptionRow = {
  endpoint: string
  staff_id: string
  p256dh: string
  auth: string
}

const STALE_MS = 7 * 7 * 24 * 60 * 60 * 1000
const VAPID_SUBJECT = 'https://dido-shop.github.io/'

export function vapidPublicKey() {
  return String(Deno.env.get('VAPID_PUBLIC_KEY') || '').trim()
}

export async function savePushSubscription(
  supabaseAdmin: SupabaseAdmin,
  staffId: string,
  body: Record<string, unknown>,
  userAgent: string,
) {
  const endpoint = String(body.endpoint || '').trim()
  const keys = body.keys && typeof body.keys === 'object' ? (body.keys as Record<string, unknown>) : {}
  const p256dh = String(keys.p256dh || body.p256dh || '').trim()
  const auth = String(keys.auth || body.auth || '').trim()
  if (!endpoint || !p256dh || !auth) return false

  const { error } = await supabaseAdmin.from('staff_push_subscriptions').upsert({
    endpoint,
    staff_id: staffId,
    p256dh,
    auth,
    user_agent: userAgent.slice(0, 240),
    updated_at: new Date().toISOString(),
  })
  if (error) throw new Error(error.message || 'Could not save notification subscription')
  return true
}

export async function deletePushSubscription(supabaseAdmin: SupabaseAdmin, staffId: string, endpoint: string) {
  let query = supabaseAdmin.from('staff_push_subscriptions').delete().eq('staff_id', staffId)
  if (endpoint) query = query.eq('endpoint', endpoint)
  const { error } = await query
  if (error) throw new Error(error.message || 'Could not remove notification subscription')
}

function decodeBase64Url(value: string) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function encodeBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

async function inspectVapidPair(publicKey: string, privateKey: string) {
  const publicBytes = decodeBase64Url(publicKey)
  const privateBytes = decodeBase64Url(privateKey)
  const report = {
    publicBytes: publicBytes.length,
    privateBytes: privateBytes.length,
    publicUncompressed: publicBytes.length === 65 && publicBytes[0] === 4,
    pairOk: false,
    signatureBytes: 0,
    error: '',
  }
  if (!report.publicUncompressed || privateBytes.length !== 32) return report
  try {
    const signer = await crypto.subtle.importKey(
      'jwk',
      {
        kty: 'EC',
        crv: 'P-256',
        x: encodeBase64Url(publicBytes.slice(1, 33)),
        y: encodeBase64Url(publicBytes.slice(33, 65)),
        d: privateKey,
      },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign'],
    )
    const verifier = await crypto.subtle.importKey(
      'jwk',
      {
        kty: 'EC',
        crv: 'P-256',
        x: encodeBase64Url(publicBytes.slice(1, 33)),
        y: encodeBase64Url(publicBytes.slice(33, 65)),
      },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    )
    const data = new TextEncoder().encode('dido-vapid-check')
    const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer, data)
    report.signatureBytes = signature.byteLength
    report.pairOk = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verifier, signature, data)
  } catch (error) {
    report.error = error instanceof Error ? error.message : 'vapid check failed'
  }
  return report
}

async function buildStaffPush(
  row: SubscriptionRow,
  message: string,
  publicKey: string,
  privateKey: string,
) {
  return buildPushPayload(
    {
      data: message,
      options: { ttl: 60 * 60 },
    },
    {
      endpoint: row.endpoint,
      expirationTime: null,
      keys: { p256dh: row.p256dh, auth: row.auth },
    },
    {
      subject: VAPID_SUBJECT,
      publicKey,
      privateKey,
    },
  )
}

function inspectAuthorization(authorization: string, publicKey: string) {
  const scheme = authorization.startsWith('vapid ') ? 'vapid' : authorization.slice(0, 16)
  const token = /(?:^|[ ,])t=([^, ]+)/.exec(authorization)?.[1] || ''
  const key = /(?:^|[ ,])k=([^, ]+)/.exec(authorization)?.[1] || ''
  const parts = token.split('.')
  let claims: { aud?: string; sub?: string; exp?: number; iat?: number } | null = null
  try {
    claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1] || '')))
  } catch {
    claims = null
  }
  return {
    scheme,
    jwtParts: parts.length,
    aud: claims?.aud || '',
    sub: claims?.sub || '',
    exp: claims?.exp || 0,
    iat: claims?.iat || 0,
    signatureBytes: parts[2] ? decodeBase64Url(parts[2]).length : 0,
    publicKeyMatches: key === publicKey,
  }
}

async function sendStaffPush(
  row: SubscriptionRow,
  message: string,
  publicKey: string,
  privateKey: string,
) {
  const payload = await buildStaffPush(row, message, publicKey, privateKey)
  return fetch(row.endpoint, payload)
}

export async function notifyStaff(
  supabaseAdmin: SupabaseAdmin,
  audience: 'order' | 'admin-note',
  payload: { title: string; body: string; url: string },
) {
  const publicKey = vapidPublicKey()
  const privateKey = String(Deno.env.get('VAPID_PRIVATE_KEY') || '').trim()
  if (!publicKey || !privateKey) {
    console.error('push skipped: VAPID keys are missing')
    return
  }

  const { data: staffRows, error: staffError } = await supabaseAdmin
    .from('staff')
    .select('id, role, active, last_login_at')
  if (staffError) throw new Error(staffError.message || 'Could not load staff')

  const staff = (staffRows || []) as StaffPushRow[]
  const staleBefore = Date.now() - STALE_MS
  const keep = new Set<string>()
  const drop: string[] = []

  for (const person of staff) {
    const loggedInAt = person.last_login_at ? new Date(person.last_login_at).getTime() : 0
    const stale = !loggedInAt || loggedInAt < staleBefore
    const allowedRole = audience === 'order' ? person.role === 'admin' || person.role === 'confirmer' : person.role === 'admin'
    if (!person.active || stale) drop.push(person.id)
    else if (allowedRole) keep.add(person.id)
  }

  const known = new Set(staff.map((person) => person.id))
  if (drop.length) {
    await supabaseAdmin.from('staff_push_subscriptions').delete().in('staff_id', drop)
  }

  const { data: subs, error: subError } = await supabaseAdmin
    .from('staff_push_subscriptions')
    .select('endpoint, staff_id, p256dh, auth')
  if (subError) throw new Error(subError.message || 'Could not load notification subscriptions')

  const missingStaff = ((subs || []) as SubscriptionRow[])
    .filter((row) => !known.has(row.staff_id))
    .map((row) => row.endpoint)
  if (missingStaff.length) {
    await supabaseAdmin.from('staff_push_subscriptions').delete().in('endpoint', missingStaff)
  }

  const message = JSON.stringify(payload)

  for (const row of (subs || []) as SubscriptionRow[]) {
    if (!keep.has(row.staff_id)) continue
    try {
      const response = await sendStaffPush(row, message, publicKey, privateKey)
      if (response.status === 404 || response.status === 410) {
        await supabaseAdmin.from('staff_push_subscriptions').delete().eq('endpoint', row.endpoint)
      } else if (!response.ok) {
        const reason = (await response.text()).replace(/\s+/g, ' ').slice(0, 180)
        console.error('push rejected', response.status, reason)
        if (response.status === 400 && reason.includes('VapidPkHashMismatch')) {
          await supabaseAdmin.from('staff_push_subscriptions').delete().eq('endpoint', row.endpoint)
        }
      }
    } catch (error) {
      console.error('push failed', error instanceof Error ? error.message : 'unknown error')
    }
  }
}

export async function probeStaffPush(supabaseAdmin: SupabaseAdmin) {
  const publicKey = vapidPublicKey()
  const privateKey = String(Deno.env.get('VAPID_PRIVATE_KEY') || '').trim()
  const pair = await inspectVapidPair(publicKey, privateKey)
  const { data: subs, error } = await supabaseAdmin
    .from('staff_push_subscriptions')
    .select('endpoint, staff_id, p256dh, auth')
  if (error) throw new Error(error.message || 'Could not load notification subscriptions')

  const message = JSON.stringify({
    title: 'Dido Shop',
    body: 'Test de notification',
    url: './#/admin',
  })
  const results = []
  for (const row of (subs || []) as SubscriptionRow[]) {
    const host = new URL(row.endpoint).host
    try {
      const payload = await buildStaffPush(row, message, publicKey, privateKey)
      const auth = inspectAuthorization(String(payload.headers?.authorization || ''), publicKey)
      const response = await fetch(row.endpoint, payload)
      const reason = response.ok ? '' : (await response.text()).replace(/\s+/g, ' ').slice(0, 180)
      results.push({ host, status: response.status, reason, auth })
    } catch (sendError) {
      results.push({
        host,
        status: 0,
        reason: sendError instanceof Error ? sendError.message : 'send failed',
        auth: null,
      })
    }
  }
  return { pair, results }
}
