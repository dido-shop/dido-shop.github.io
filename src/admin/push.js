import { callApi } from '../lib/api.js'

const GUIDE_KEY = 'dido-push-guide'

export function pushSupported() {
  return Boolean(window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)
}

export function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

export function notificationPermission() {
  return pushSupported() ? Notification.permission : 'unsupported'
}

export function guideDismissed() {
  try {
    return sessionStorage.getItem(GUIDE_KEY) === 'later'
  } catch {
    return false
  }
}

export function dismissGuide() {
  try {
    sessionStorage.setItem(GUIDE_KEY, 'later')
  } catch {
    /* ignore */
  }
}

export async function registerPushWorker() {
  if (!('serviceWorker' in navigator)) return null
  const url = new URL('./sw.js', window.location.href)
  const registration = await navigator.serviceWorker.register(url, { updateViaCache: 'none' })
  registration.update().catch(() => {})
  return registration
}

function urlBase64ToUint8Array(value) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

function sameApplicationServerKey(subscription, publicKey) {
  const current = subscription?.options?.applicationServerKey
  if (!current) return false
  const left = new Uint8Array(current)
  const right = urlBase64ToUint8Array(publicKey)
  if (left.length !== right.length) return false
  return left.every((byte, index) => byte === right[index])
}

export async function subscribeStaffPush() {
  if (!pushSupported()) return { ok: false, reason: 'unsupported' }
  if (isIos() && !isStandalone()) return { ok: false, reason: 'ios-home' }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return { ok: false, reason: permission }

  const keyResult = await callApi('admin.push.key', {})
  const publicKey = keyResult.payload?.publicKey
  if (!keyResult.ok || !publicKey) return { ok: false, reason: 'missing-key' }

  const registration = (await registerPushWorker()) || (await navigator.serviceWorker.ready)
  await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()
  const staleKey = subscription && !sameApplicationServerKey(subscription, publicKey)
  if (subscription && (isIos() || staleKey)) {
    await subscription.unsubscribe()
    subscription = null
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
  }

  const saved = await callApi('admin.push.subscribe', subscription.toJSON())
  if (!saved.ok) return { ok: false, reason: saved.message || 'save-failed' }
  return { ok: true }
}
