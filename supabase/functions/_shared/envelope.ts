export const CODES = {
  success: 2000,
  validation: 4000,
  unauthorized: 4001,
  forbidden: 4003,
  notFound: 4004,
  conflict: 4090,
  server: 5000,
}

export function ok(payload, status = 200) {
  return json({ code: CODES.success, status: 'success', payload }, status)
}

export function fail(code, message, status = 400, extra = {}) {
  return json(
    {
      code,
      status: 'error',
      payload: { message, ...extra },
    },
    status,
  )
}

export function listPayload(key: string, items: unknown[], itemCount = items.length) {
  return {
    [key]: items,
    Item_count: itemCount,
  }
}

export function pagePayload(
  key: string,
  items: unknown[],
  itemCount: number,
  page: number,
  pageSize: number,
) {
  return {
    [key]: items,
    Item_count: itemCount,
    page,
    page_size: pageSize,
    page_count: Math.max(1, Math.ceil(itemCount / pageSize)),
  }
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  })
}

export function cors() {
  return new Response('ok', {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  })
}
