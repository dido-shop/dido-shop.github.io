import { shopCategories, shopImageSrc } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'

export default function Categories({ categories, products = [] }) {
  const { t, loc } = useLang()
  const listed = shopCategories(categories, products)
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
          {listed.length === 0 && <p className="empty-note">{t('cats.empty')}</p>}
          {listed.map((category) => (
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
      </section>
    </main>
  )
}
