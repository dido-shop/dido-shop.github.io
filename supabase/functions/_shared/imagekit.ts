const AUTH_TTL_SECONDS = 30 * 60

function toHex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function hmacSha1(secret: string, message: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message))
  return toHex(signature)
}

export async function createImagekitAuth() {
  const privateKey = Deno.env.get('IMAGEKIT_PRIVATE_KEY')
  if (!privateKey) {
    throw new Error('IMAGEKIT_PRIVATE_KEY is not set')
  }

  const token = crypto.randomUUID()
  const expire = Math.floor(Date.now() / 1000) + AUTH_TTL_SECONDS
  const signature = await hmacSha1(privateKey, `${token}${expire}`)

  return { token, expire, signature }
}

type ImagekitFile = {
  fileId?: string
  name?: string
  url?: string
}

function imagekitAuthHeader() {
  const privateKey = Deno.env.get('IMAGEKIT_PRIVATE_KEY')
  if (!privateKey) throw new Error('IMAGEKIT_PRIVATE_KEY is not set')
  return `Basic ${btoa(`${privateKey}:`)}`
}

function shopImageEndpoint() {
  return String(Deno.env.get('IMAGEKIT_URL_ENDPOINT') || '').replace(/\/$/, '')
}

export function isManagedImageUrl(url: string) {
  const endpoint = shopImageEndpoint()
  const value = String(url || '').split('?')[0]
  return Boolean(endpoint && value.startsWith(`${endpoint}/`))
}

function fileNameFromUrl(url: string) {
  try {
    const path = new URL(String(url).split('?')[0]).pathname
    return decodeURIComponent(path.split('/').filter(Boolean).pop() || '')
  } catch {
    return ''
  }
}

async function listImagekitFiles(skip = 0): Promise<ImagekitFile[]> {
  const query = new URLSearchParams({ limit: '100', skip: String(skip) })
  const response = await fetch(`https://api.imagekit.io/v1/files?${query}`, {
    headers: { Authorization: imagekitAuthHeader(), Accept: 'application/json' },
  })
  if (!response.ok) return []
  const data = await response.json()
  return Array.isArray(data) ? data as ImagekitFile[] : []
}

async function findImagekitFile(url: string): Promise<ImagekitFile | null> {
  const name = fileNameFromUrl(url)
  if (!name) return null
  const query = new URLSearchParams({
    searchQuery: `name="${name.replace(/"/g, '')}"`,
    limit: '20',
  })
  const response = await fetch(`https://api.imagekit.io/v1/files?${query}`, {
    headers: { Authorization: imagekitAuthHeader(), Accept: 'application/json' },
  })
  if (!response.ok) return null
  const data = await response.json()
  const files = Array.isArray(data) ? data as ImagekitFile[] : []
  const bare = String(url).split('?')[0]
  return files.find((file) => String(file.url || '').split('?')[0] === bare) || files.find((file) => file.name === name) || null
}

async function deleteImagekitFile(fileId: string) {
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: imagekitAuthHeader(), Accept: 'application/json' },
  })
  return response.ok || response.status === 404
}

export async function deleteUnusedImagekitUrls(
  urls: string[],
  referenced: Set<string>,
) {
  const unique = [...new Set(urls.map((url) => String(url || '').split('?')[0]).filter(isManagedImageUrl))]
  for (const url of unique) {
    if (referenced.has(url)) continue
    try {
      const file = await findImagekitFile(url)
      if (file?.fileId) await deleteImagekitFile(file.fileId)
    } catch {
      /* keep going so one missing file does not block the rest */
    }
  }
}

export async function cleanupOrphanDidoFiles(referenced: Set<string>) {
  let skip = 0
  let removed = 0
  for (let page = 0; page < 20; page += 1) {
    const files = await listImagekitFiles(skip)
    if (!files.length) break
    for (const file of files) {
      const name = String(file.name || '')
      const url = String(file.url || '').split('?')[0]
      if (!name.startsWith('dido-') || !file.fileId || !isManagedImageUrl(url)) continue
      if (referenced.has(url)) continue
      if (await deleteImagekitFile(file.fileId)) removed += 1
    }
    if (files.length < 100) break
    skip += files.length
  }
  return removed
}
