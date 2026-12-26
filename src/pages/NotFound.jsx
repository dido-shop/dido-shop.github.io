import { useLang } from '../lib/i18n.js'

export default function NotFound() {
  const { t } = useLang()
  return (
    <main className="page">
      <section className="section">
        <div className="wrap empty-panel">
          <p className="eyebrow">{t('missing.eyebrow')}</p>
          <h1>{t('missing.title')}</h1>
          <p>{t('missing.text')}</p>
          <a className="btn btn-dark" href="#/boutique">
            {t('cart.shop')}
          </a>
        </div>
      </section>
    </main>
  )
}
