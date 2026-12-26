import { createClient } from 'npm:@supabase/supabase-js@2'
import { CODES, cors, fail } from '../_shared/envelope.ts'
import { handleAdmin } from '../_shared/admin.ts'
import { lookupSession, readBearerToken } from '../_shared/auth.ts'
import { handleImagekitAuth, handleImagekitCleanup, handleImagekitDiscard } from '../_shared/imagekit-handler.ts'
import { handleShop } from '../_shared/shop.ts'

const SHOP_ACTIONS = new Set([
  'shop.home',
  'shop.products',
  'shop.categories',
  'shop.product',
  'shop.cart',
  'shop.settings',
  'shop.order.create',
  'shop.order.receipt',
])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return cors()
  if (req.method !== 'POST') return fail(CODES.validation, 'Use POST', 405)

  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) return fail(CODES.server, 'Backend is not configured', 500)

  let body: Record<string, unknown> = {}
  try {
    body = await req.json()
  } catch {
    return fail(CODES.validation, 'Invalid JSON', 400)
  }

  const action = String(body.action || '').trim()
  if (!action) return fail(CODES.validation, 'Missing action', 400)

  const supabaseAdmin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  try {
    if (SHOP_ACTIONS.has(action)) {
      return await handleShop(action, body, supabaseAdmin, req)
    }

    if (action === 'imagekit.auth' || action === 'imagekit.discard' || action === 'imagekit.cleanup') {
      const session = await lookupSession(readBearerToken(req), supabaseAdmin)
      if (action === 'imagekit.auth') return await handleImagekitAuth(req, session)
      if (action === 'imagekit.discard') return await handleImagekitDiscard(body, session, supabaseAdmin)
      return await handleImagekitCleanup(session, supabaseAdmin)
    }

    const session =
      action === 'staff.login' ? null : await lookupSession(readBearerToken(req), supabaseAdmin)
    return await handleAdmin(action, body, supabaseAdmin, session, req)
  } catch {
    return fail(CODES.server, 'Server error', 500)
  }
})
