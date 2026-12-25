import { LANGS, useLang } from '../lib/i18n.js'

const LABELS = { fr: 'FR', en: 'EN', ar: 'ع' }

export default function LangSwitch({ tone = 'light' }) {
  const { lang, setLang, t } = useLang()

  return (
    <div className={`lang-switch lang-switch-${tone}`} role="group" aria-label={t('lang.label')}>
      {LANGS.map((code) => (
        <button
          key={code}
          className={lang === code ? 'is-active' : ''}
          type="button"
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
        >
          {LABELS[code]}
        </button>
      ))}
    </div>
  )
}
