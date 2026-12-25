import { CODES, fail, ok } from './envelope.ts'
import { cleanupOrphanDidoFiles, createImagekitAuth, deleteUnusedImagekitUrls, isManagedImageUrl } from './imagekit.ts'

type StaffSession = {
  role?: string
  active?: boolean
} | null

function canUpload(staff: StaffSession) {
  if (!staff || typeof staff !== 'object') return false
  if (staff.active === false) return false
  return staff.role === 'admin'
}

export async function handleImagekitAuth(req: Request, staff: StaffSession) {
  if (req.method !== 'POST') {
    return fail(CODES.validation, 'Invalid request', 400)
  }

  if (!staff) {
    return fail(CODES.unauthorized, 'Unauthorized', 401)
  }

  if (!canUpload(staff)) {
    return fail(CODES.forbidden, 'Forbidden', 403)
  }

  const publicKey = Deno.env.get('IMAGEKIT_PUBLIC_KEY')
  const urlEndpoint = Deno.env.get('IMAGEKIT_URL_ENDPOINT')
  if (!publicKey || !urlEndpoint) {
    return fail(CODES.server, 'ImageKit is not configured', 500)
  }

  try {
    const auth = await createImagekitAuth()
    return ok({
      token: auth.token,
      expire: auth.expire,
      signature: auth.signature,
      publicKey,
      urlEndpoint,
    })
  } catch {
    return fail(CODES.server, 'ImageKit is not configured', 500)
  }
}

type ImageAdmin = {
  from: (table: string) => any
}

async function referencedImageUrls(supabaseAdmin: ImageAdmin) {
  const { data, error } = await supabaseAdmin.from('product_colors').select('image, image_small')
  if (error) throw new Error(error.message || 'Could not read product images')
  return new Set(
    ((data || []) as Array<{ image?: string; image_small?: string }>)
      .flatMap((row) => [row.image, row.image_small])
      .map((url) => String(url || '').split('?')[0])
      .filter(Boolean),
  )
}

export async function handleImagekitDiscard(
  body: Record<string, unknown>,
  staff: StaffSession,
  supabaseAdmin: ImageAdmin,
) {
  if (!staff) return fail(CODES.unauthorized, 'Unauthorized', 401)
  if (!canUpload(staff)) return fail(CODES.forbidden, 'Forbidden', 403)
  const urls = Array.isArray(body.urls) ? body.urls.map((url) => String(url || '')).filter(isManagedImageUrl) : []
  try {
    const referenced = await referencedImageUrls(supabaseAdmin)
    await deleteUnusedImagekitUrls(urls, referenced)
    return ok({ discarded: urls.length })
  } catch {
    return fail(CODES.server, 'Could not delete unused images', 500)
  }
}

export async function handleImagekitCleanup(staff: StaffSession, supabaseAdmin: ImageAdmin) {
  if (!staff) return fail(CODES.unauthorized, 'Unauthorized', 401)
  if (!canUpload(staff)) return fail(CODES.forbidden, 'Forbidden', 403)
  try {
    const referenced = await referencedImageUrls(supabaseAdmin)
    const removed = await cleanupOrphanDidoFiles(referenced)
    return ok({ removed })
  } catch {
    return fail(CODES.server, 'Could not clean unused images', 500)
  }
}
