import { readEnvelope } from './envelope.js'
import { IMAGE_OUTPUT, IMAGE_SMALL } from './mockUpload.js'

const IMAGEKIT_UPLOAD_URL = 'https://upload.imagekit.io/api/v1/files/upload'

function reportProgress(onProgress, value) {
  if (typeof onProgress === 'function') onProgress(value)
}

async function requestImagekitAuth(token) {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!baseUrl || !anonKey) {
    throw new Error('Upload is not configured')
  }
  if (!token) {
    throw new Error('Unauthorized')
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/functions/v1/api`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action: 'imagekit.auth' }),
  })

  let body = null
  try {
    body = await response.json()
  } catch {
    throw new Error('Invalid response')
  }

  const envelope = readEnvelope(body)
  if (!envelope.ok) {
    throw new Error(envelope.message || 'Unauthorized')
  }

  const payload = envelope.payload || {}
  if (!payload.token || !payload.expire || !payload.signature || !payload.publicKey) {
    throw new Error('Invalid upload auth')
  }

  return payload
}

function uploadExtension(blob) {
  if (blob?.type === 'image/webp') return 'webp'
  if (blob?.type === 'image/png') return 'png'
  return 'jpg'
}

function uploadToImagekit(blob, auth, onProgress) {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', blob, `dido-${Date.now()}.${uploadExtension(blob)}`)
    form.append('fileName', `dido-${Date.now()}.${uploadExtension(blob)}`)
    form.append('publicKey', auth.publicKey)
    form.append('signature', auth.signature)
    form.append('expire', String(auth.expire))
    form.append('token', auth.token)
    form.append('useUniqueFileName', 'true')

    const xhr = new XMLHttpRequest()
    xhr.open('POST', IMAGEKIT_UPLOAD_URL)
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return
      const value = Math.max(0, Math.min(99, Math.round((event.loaded / event.total) * 100)))
      reportProgress(onProgress, value)
    }
    xhr.onload = () => {
      let body = null
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        reject(new Error('upload'))
        return
      }

      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(body?.message || 'upload'))
        return
      }

      const url = body?.url || (auth.urlEndpoint && body?.filePath ? `${String(auth.urlEndpoint).replace(/\/$/, '')}${body.filePath}` : '')
      if (!url) {
        reject(new Error('upload'))
        return
      }

      resolve(url)
    }
    xhr.onerror = () => reject(new Error('upload'))
    xhr.send(form)
  })
}

export async function uploadPreparedImage(blob, { token, onProgress, maxBytes = IMAGE_OUTPUT.maxBytes } = {}) {
  if (!blob || typeof blob.size !== 'number') {
    throw new Error('image')
  }
  if (blob.size > maxBytes) {
    throw new Error('too-large')
  }

  reportProgress(onProgress, 0)
  const auth = await requestImagekitAuth(token)
  const url = await uploadToImagekit(blob, auth, onProgress)
  reportProgress(onProgress, 100)
  return url
}

export async function uploadPreparedPair(large, small, { token, onProgress } = {}) {
  const image = await uploadPreparedImage(large, {
    token,
    onProgress: (value) => reportProgress(onProgress, Math.round(value * 0.7)),
  })
  const imageSmall = await uploadPreparedImage(small, {
    token,
    maxBytes: IMAGE_SMALL.maxBytes,
    onProgress: (value) => reportProgress(onProgress, 70 + Math.round(value * 0.3)),
  })
  return { image, imageSmall }
}

export async function discardImagekitUrls(urls, token) {
  const list = [...new Set((urls || []).filter(Boolean))]
  if (!list.length) return { ok: true }
  const baseUrl = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!baseUrl || !anonKey || !token) return { ok: false }
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/functions/v1/api`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action: 'imagekit.discard', urls: list }),
  })
  try {
    return readEnvelope(await response.json())
  } catch {
    return { ok: false }
  }
}
