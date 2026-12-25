const STAFF_KEY = 'dido-staff'
const SESSION_KEY = 'dido-admin'

export const DEMO_ADMIN = { role: 'admin', id: 'admin', name: 'Admin', username: 'admin' }

export const demoStaff = [
  {
    id: 'staff-amina',
    name: 'Amina',
    username: 'confirm',
    password: 'dido',
    active: true,
  },
]

function writeStaff(list) {
  localStorage.setItem(STAFF_KEY, JSON.stringify(list))
  window.dispatchEvent(new Event('dido-store'))
}

export function loadStaff() {
  try {
    const raw = localStorage.getItem(STAFF_KEY)
    if (!raw) {
      writeStaff(demoStaff)
      return demoStaff
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : demoStaff
  } catch {
    return demoStaff
  }
}

export function saveStaff(list) {
  writeStaff(list)
}

export function readSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    if (raw === '1') return DEMO_ADMIN
    const parsed = JSON.parse(raw)
    if (!parsed?.role || !parsed?.username) return null
    return parsed
  } catch {
    return null
  }
}

export function writeSession(session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY)
}

export function sessionStillValid(session) {
  if (!session?.token || !session?.role || !session?.username) return false
  return session.role === 'admin' || session.role === 'confirmer'
}
