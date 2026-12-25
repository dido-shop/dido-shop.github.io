import { readEnvelope } from './envelope.js'
import { readLang } from './i18n.js'

const SESSION_KEY = 'dido-admin'

export function apiConfigured() {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
}

export function publicErrorMessage(message, t) {
  if (message === 'Backend is not configured') return t('backend.missing')
  if (message === 'Network error') return t('backend.network')
  return message
}

export function readStaffToken() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw || raw === '1') return ''
    const parsed = JSON.parse(raw)
    return parsed?.token || ''
  } catch {
    return ''
  }
}

function bearerFor(action, token, anonKey) {
  if (String(action || '').startsWith('shop.')) return anonKey
  return token || anonKey
}

const inflight = new Map()

async function sendApi(baseUrl, anonKey, token, action, body) {
  const headers = {
    'Content-Type': 'application/json',
    apikey: anonKey,
    Authorization: `Bearer ${bearerFor(action, token, anonKey)}`,
  }

  let response
  try {
    response = await fetch(`${baseUrl.replace(/\/$/, '')}/functions/v1/api`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, code: 5000, message: 'Network error', payload: {} }
  }

  let json = null
  try {
    json = await response.json()
  } catch {
    return { ok: false, code: 5000, message: 'Invalid response', payload: {} }
  }

  return readEnvelope(json)
}

export async function callApi(action, body = {}, token = readStaffToken()) {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!baseUrl || !anonKey) {
    return {
      ok: false,
      code: 5000,
      message: 'Backend is not configured',
      payload: {},
    }
  }

  const payload = { ...body, action, lang: body.lang || readLang() }
  const key = JSON.stringify({
    action,
    payload,
    auth: bearerFor(action, token, anonKey),
  })
  const pending = inflight.get(key)
  if (pending) return pending

  const request = sendApi(baseUrl, anonKey, token, action, payload).finally(() => {
    if (inflight.get(key) === request) inflight.delete(key)
  })
  inflight.set(key, request)
  return request
}
