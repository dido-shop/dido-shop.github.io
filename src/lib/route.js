import { useEffect, useState } from 'react'

export function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [pathPart, query = ''] = raw.split('?')
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`
  return {
    path: path === '' ? '/' : path,
    params: new URLSearchParams(query),
  }
}

function hashTarget(to) {
  return to.startsWith('#') ? to : `#${to.startsWith('/') ? to : `/${to}`}`
}

export function navigate(to) {
  const next = hashTarget(to)
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    return
  }
  window.location.hash = next
}

export function replaceRoute(to) {
  const next = hashTarget(to)
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    return
  }
  const url = new URL(window.location.href)
  url.hash = next
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function useHashRoute() {
  const [route, setRoute] = useState(parseHash)

  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash())
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', onChange)
    window.addEventListener('popstate', onChange)
    window.addEventListener('pageshow', onChange)
    if (!window.location.hash) window.location.hash = '#/'
    return () => {
      window.removeEventListener('hashchange', onChange)
      window.removeEventListener('popstate', onChange)
      window.removeEventListener('pageshow', onChange)
    }
  }, [])

  return route
}
