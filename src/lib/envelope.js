export const CODES = {
  success: 2000,
  validation: 4000,
  unauthorized: 4001,
  forbidden: 4003,
  notFound: 4004,
  conflict: 4090,
  server: 5000,
}

export function isSuccess(body) {
  return body && body.code === CODES.success && body.status === 'success'
}

export function readEnvelope(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, code: CODES.server, message: 'Invalid response', payload: null }
  }
  if (isSuccess(body)) {
    return { ok: true, code: body.code, message: '', payload: body.payload ?? {} }
  }
  return {
    ok: false,
    code: body.code || CODES.server,
    message: body.payload?.message || 'Request failed',
    payload: body.payload ?? {},
  }
}
