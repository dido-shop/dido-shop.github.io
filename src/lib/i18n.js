import { createContext, createElement, useContext, useEffect, useMemo, useState } from 'react'
import { ui } from '../i18n/ui.js'

export const LANGS = ['fr', 'en', 'ar']
export const LANG_KEY = 'dido-lang'

function langFromSearch(search) {
  try {
    const value = new URLSearchParams(search).get('lang')
    return LANGS.includes(value) ? value : ''
  } catch {
    return ''
  }
}

export function langFromLocation() {
  if (typeof window === 'undefined') return ''
  const fromSearch = langFromSearch(window.location.search)
  if (fromSearch) return fromSearch
  const hash = window.location.hash.replace(/^#/, '')
  const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : ''
  return langFromSearch(query)
}

export function readLang() {
  const fromUrl = langFromLocation()
  if (fromUrl) return fromUrl
  try {
    const stored = localStorage.getItem(LANG_KEY)
    return LANGS.includes(stored) ? stored : 'fr'
  } catch {
    return 'fr'
  }
}

export function syncLangUrl(lang) {
  if (typeof window === 'undefined') return
  const next = LANGS.includes(lang) ? lang : 'fr'
  const url = new URL(window.location.href)
  url.searchParams.set('lang', next)
  const hash = url.hash.replace(/^#/, '')
  if (hash.includes('?')) {
    const [path, query = ''] = hash.split('?')
    const params = new URLSearchParams(query)
    if (params.has('lang')) {
      params.delete('lang')
      const rest = params.toString()
      url.hash = rest ? `#${path}?${rest}` : `#${path}`
    }
  }
  const target = `${url.pathname}${url.search}${url.hash}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (target !== current) window.history.replaceState(null, '', target)
}

export function applyLang(lang) {
  const next = LANGS.includes(lang) ? lang : 'fr'
  document.documentElement.lang = next
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr'
  document.documentElement.classList.toggle('is-rtl', next === 'ar')
  return next
}

export function emptyI18n() {
  return { fr: '', en: '', ar: '' }
}

export function asI18n(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return {
      fr: value.fr ?? '',
      en: value.en ?? '',
      ar: value.ar ?? '',
    }
  }
  if (typeof value === 'string') return { fr: value, en: '', ar: '' }
  return emptyI18n()
}

export function tx(fr, en, ar) {
  return { fr, en, ar }
}

export function toI18n(value, fallback) {
  const base = fallback && typeof fallback === 'object' ? fallback : null
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return {
      fr: String(value.fr || base?.fr || '').trim(),
      en: String(value.en || base?.en || value.fr || base?.fr || '').trim(),
      ar: String(value.ar || base?.ar || value.fr || base?.fr || '').trim(),
    }
  }
  if (typeof value === 'string' && value.trim()) {
    const text = value.trim()
    return {
      fr: text,
      en: String(base?.en || text).trim(),
      ar: String(base?.ar || text).trim(),
    }
  }
  if (base) {
    return {
      fr: String(base.fr || '').trim(),
      en: String(base.en || base.fr || '').trim(),
      ar: String(base.ar || base.fr || '').trim(),
    }
  }
  return emptyI18n()
}

export function loc(value, lang = readLang()) {
  if (value == null) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return String(value[lang] || value.fr || value.en || value.ar || '')
}

export function i18nFilled(value) {
  const next = asI18n(value)
  return Boolean(String(next.fr).trim() && String(next.en).trim() && String(next.ar).trim())
}

export function i18nText(value) {
  const next = toI18n(value)
  return `${next.fr} ${next.en} ${next.ar}`
}

export function trimI18n(value) {
  const next = asI18n(value)
  return {
    fr: String(next.fr).trim(),
    en: String(next.en).trim(),
    ar: String(next.ar).trim(),
  }
}

export function translate(lang, key, vars = {}) {
  const table = ui[lang] || ui.fr
  let text = table[key] ?? ui.fr[key] ?? key
  Object.entries(vars).forEach(([name, value]) => {
    text = text.replaceAll(`{${name}}`, String(value))
  })
  return text
}

const LangContext = createContext(null)

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => applyLang(readLang()))

  useEffect(() => {
    applyLang(lang)
    localStorage.setItem(LANG_KEY, lang)
    syncLangUrl(lang)
  }, [lang])

  useEffect(() => {
    const syncFromUrl = () => {
      const fromUrl = langFromLocation()
      if (!fromUrl) return
      setLangState((current) => {
        if (current === fromUrl) return current
        applyLang(fromUrl)
        localStorage.setItem(LANG_KEY, fromUrl)
        return fromUrl
      })
    }
    window.addEventListener('popstate', syncFromUrl)
    window.addEventListener('pageshow', syncFromUrl)
    window.addEventListener('hashchange', syncFromUrl)
    return () => {
      window.removeEventListener('popstate', syncFromUrl)
      window.removeEventListener('pageshow', syncFromUrl)
      window.removeEventListener('hashchange', syncFromUrl)
    }
  }, [])

  const value = useMemo(
    () => ({
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      setLang: (next) => {
        const applied = applyLang(next)
        localStorage.setItem(LANG_KEY, applied)
        syncLangUrl(applied)
        setLangState(applied)
      },
      t: (key, vars) => translate(lang, key, vars),
      loc: (entry) => loc(entry, lang),
    }),
    [lang],
  )

  return createElement(LangContext.Provider, { value }, children)
}

if (typeof document !== 'undefined') applyLang(readLang())

export function useLang() {
  const context = useContext(LangContext)
  if (!context) {
    const lang = readLang()
    return {
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      setLang: () => {},
      t: (key, vars) => translate(lang, key, vars),
      loc: (entry) => loc(entry, lang),
    }
  }
  return context
}
