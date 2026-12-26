import webpush from 'npm:web-push@3.6.7'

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

export async function notifyStaff(
  supabaseAdmin: SupabaseAdmin,
  audience: 'order' | 'admin-note',
  payload: { title: string; body: string; url: string },
) {
  const publicKey = vapidPublicKey()
  const privateKey = String(Deno.env.get('VAPID_PRIVATE_KEY') || '').trim()
  if (!publicKey || !privateKey) return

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

  webpush.setVapidDetails('https://dido-shop.github.io/', publicKey, privateKey)
  const message = JSON.stringify(payload)

  for (const row of (subs || []) as SubscriptionRow[]) {
    if (!keep.has(row.staff_id)) continue
    try {
      await webpush.sendNotification(
        {
          endpoint: row.endpoint,
          keys: { p256dh: row.p256dh, auth: row.auth },
        },
        message,
      )
    } catch (error) {
      const status = Number((error as { statusCode?: number })?.statusCode || 0)
      if (status === 404 || status === 410) {
        await supabaseAdmin.from('staff_push_subscriptions').delete().eq('endpoint', row.endpoint)
      }
    }
  }
}
