export type Lang = 'fr' | 'en' | 'ar'
export type I18n = { fr: string; en: string; ar: string }

const LANGS: Lang[] = ['fr', 'en', 'ar']

export function readLang(value: unknown): Lang {
  const lang = String(value || '').trim()
  return LANGS.includes(lang as Lang) ? (lang as Lang) : 'fr'
}

export function asI18n(value: unknown): I18n {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>
    const fr = String(record.fr ?? '').trim()
    const en = String(record.en ?? fr).trim()
    const ar = String(record.ar ?? fr).trim()
    return { fr, en: en || fr, ar: ar || fr }
  }
  if (typeof value === 'string' && value.trim()) {
    const text = value.trim()
    return { fr: text, en: text, ar: text }
  }
  return { fr: '', en: '', ar: '' }
}

export function localize(value: unknown, lang: Lang): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  const text = asI18n(value)
  return text[lang] || text.fr || text.en || text.ar || ''
}

export function readPage(value: unknown): number {
  const page = Number(value)
  if (!Number.isInteger(page) || page < 1) return 1
  return page
}

export function pageRange(page: number, pageSize: number) {
  const from = (page - 1) * pageSize
  return { from, to: from + pageSize - 1 }
}
