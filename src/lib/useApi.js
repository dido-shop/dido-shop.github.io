import { useEffect, useRef, useState } from 'react'
import { callApi } from './api.js'
import { navigate, replaceRoute } from './route.js'

export function useApi(action, body, deps, enabled = true) {
  const [state, setState] = useState({ loading: Boolean(enabled), error: '', payload: null })
  const requestRef = useRef(0)

  useEffect(() => {
    if (!enabled) {
      requestRef.current += 1
      setState({ loading: false, error: '', payload: null })
      return undefined
    }
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    setState((current) => ({ ...current, loading: true, error: '' }))
    callApi(action, body).then((result) => {
      if (requestRef.current !== requestId) return
      if (!result.ok) {
        setState({ loading: false, error: result.message || 'Request failed', payload: null })
        return
      }
      setState({ loading: false, error: '', payload: result.payload || {} })
    })
    return () => {
      if (requestRef.current === requestId) requestRef.current += 1
    }
    // The caller passes the values that should refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled])

  return state
}

export function pageFromParams(params) {
  const page = Number(params.get('page') || 1)
  return Number.isInteger(page) && page > 0 ? page : 1
}

export function withPage(path, params, page) {
  const next = new URLSearchParams(params)
  if (page <= 1) next.delete('page')
  else next.set('page', String(page))
  const query = next.toString()
  return query ? `${path}?${query}` : path
}

export function paramOr(params, key, fallback = 'all') {
  return params.get(key) || fallback
}

export function writeListQuery(path, params, patch, { replace = false } = {}) {
  const next = new URLSearchParams(params)
  Object.entries(patch).forEach(([key, value]) => {
    const text = value == null ? '' : String(value).trim()
    if (!text || text === 'all') next.delete(key)
    else next.set(key, text)
  })
  if (!Object.prototype.hasOwnProperty.call(patch, 'page')) next.delete('page')
  const query = next.toString()
  const to = query ? `${path}?${query}` : path
  if (replace) replaceRoute(to)
  else navigate(to)
}
