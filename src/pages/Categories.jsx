import { shopImageSrc } from '../data/catalog.js'
import Pager from '../components/Pager.jsx'
import { navigate } from '../lib/route.js'
import { withPage } from '../lib/useApi.js'
import { useEffect } from 'react'
import { useLang } from '../lib/i18n.js'

export default function Categories({ categories, page = 1, pageCount = 1 }) {
  const { t, loc } = useLang()
  useEffect(() => {
    if (pageCount > 0 && page > pageCount) navigate(withPage('/categories', new URLSearchParams(), pageCount))
  }, [page, pageCount])
  return (
    <main className="page">
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">{t('cats.eyebrow')}</p>
          <h1>{t('cats.title')}</h1>
          <p>{t('cats.intro')}</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap category-grid">
          {categories.length === 0 && <p className="empty-note">{t('cats.empty')}</p>}
          {categories.map((category) => (
            <a className="category-card" href={`#/boutique?categorie=${category.id}`} key={category.id}>
              <img src={shopImageSrc(category.image, 640)} alt={loc(category.name)} loading="lazy" decoding="async" />
              <div className="category-body">
                <h3>{loc(category.name)}</h3>
                <p>{loc(category.detail)}</p>
                <span className="category-cta">{t('home.seeSelection')}</span>
              </div>
            </a>
          ))}
        </div>
        <div className="wrap">
          <Pager page={page} pageCount={pageCount} onPage={(next) => navigate(withPage('/categories', new URLSearchParams(), next))} />
        </div>
      </section>
    </main>
  )
}
