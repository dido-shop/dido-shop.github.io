import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { filterProducts, shopCategories, shopImageSrc } from '../data/catalog.js'
import ProductCard from '../components/ProductCard.jsx'
import { IconCash, IconChat, IconReturn, IconTruck } from '../components/Icons.jsx'
import { useLang } from '../lib/i18n.js'

gsap.registerPlugin(useGSAP)

export default function Home({
  categories,
  products,
  settings,
  cart,
  shopOpen = true,
  availableCount,
  categoryCount,
  onAddToCart,
  onSetLineQty,
  onRemoveProduct,
  onOpenCart,
}) {
  const { t, loc } = useLang()
  const pageRef = useRef(null)
  const listedCategories = Number.isFinite(categoryCount) ? categories : shopCategories(categories, products)
  const visibleCategories = listedCategories.slice(0, 4)
  const availableProducts = filterProducts(products)
  const ranked = [...(Number.isFinite(availableCount) ? products : availableProducts)].sort((left, right) => {
    const rank = (product) => {
      const flags = product.flags || []
      if (flags.includes('Best-seller')) return 0
      if (flags.includes('Nouveauté')) return 1
      return 2
    }
    return rank(left) - rank(right)
  })
  const featured = ranked.slice(0, 4)
  const totalAvailable = Number.isFinite(availableCount) ? availableCount : availableProducts.length
  const totalCategories = Number.isFinite(categoryCount) ? categoryCount : listedCategories.length

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.hero-copy > *', {
          y: 18,
          autoAlpha: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: 'power2.out',
        })
        gsap.from('.category-card', {
          y: 22,
          autoAlpha: 0,
          duration: 0.55,
          stagger: 0.08,
          delay: 0.12,
          ease: 'power2.out',
        })
        gsap.from('.product-card', {
          y: 20,
          autoAlpha: 0,
          duration: 0.5,
          stagger: 0.05,
          delay: 0.18,
          ease: 'power2.out',
        })
      })
      return () => mm.revert()
    },
    { scope: pageRef },
  )

  return (
    <main ref={pageRef}>
      <section className="hero" id="accueil">
        <picture>
          <source media="(max-width: 820px)" srcSet="./hero-mobile.webp" />
          <img
            className="hero-photo"
            src="./hero-desktop.webp"
            alt={`${loc(settings.heroTitle) || t('admin.title')} ${loc(settings.heroSeason) || ''}`.trim()}
          />
        </picture>
        <div className="hero-copy">
          <p className="eyebrow">{loc(settings.heroKicker)}</p>
          <h1>
            {loc(settings.heroTitle)} <em>{loc(settings.heroSeason)}</em>
          </h1>
          <p>{loc(settings.heroText)}</p>
          <a className="btn btn-dark" href="#/boutique">
            {t('home.discover')}
          </a>
        </div>
      </section>

      <section className="section" id="categories">
        <div className="wrap">
          <div className="section-head">
            <h2>{t('home.browse')}</h2>
            <p>{t('home.browseText')}</p>
          </div>
          <div className="category-grid">
            {visibleCategories.map((category) => (
              <a className="category-card" href={`#/boutique?categorie=${category.id}`} key={category.id}>
                <img src={shopImageSrc(category.image, 640)} alt={loc(category.name)} decoding="async" />
                <div className="category-body">
                  <h3>{loc(category.name)}</h3>
                  <p>{loc(category.detail)}</p>
                  <span className="category-cta">{t('home.seeSelection')}</span>
                </div>
              </a>
            ))}
          </div>
          {totalCategories > 4 && (
            <div className="section-more">
              <a className="btn btn-dark" href="#/categories">
                {t('home.allCategories')}
              </a>
            </div>
          )}
        </div>
      </section>

      <section className="section section-soft" id="boutique">
        <div className="wrap">
          <div className="section-head">
            <h2>{t('home.featured')}</h2>
            <p>{t('home.featuredText')}</p>
          </div>
          <div className="product-grid" id="nouveautes">
            {featured.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                cart={cart}
                shopOpen={shopOpen}
                onAddToCart={onAddToCart}
                onSetLineQty={onSetLineQty}
                onRemoveProduct={onRemoveProduct}
                onOpenCart={onOpenCart}
              />
            ))}
          </div>
          {totalAvailable > 4 && (
            <div className="section-more">
              <a className="btn btn-dark" href="#/boutique">
                {t('home.allProducts')}
              </a>
            </div>
          )}
        </div>
      </section>

      <section className="collection-banner">
        <img src="./collection-banner.webp" alt={t('home.winter')} />
        <div className="collection-copy">
          <p className="eyebrow">{t('home.season')}</p>
          <h2>{t('home.winter')}</h2>
          <p>{t('home.winterText')}</p>
          <a className="btn btn-dark" href="#/boutique">
            {t('home.seeCollection')}
          </a>
        </div>
      </section>

      <section className="section" id="aide">
        <div className="wrap">
          <div className="section-head">
            <h2>{t('home.why')}</h2>
          </div>
          <div className="benefit-grid">
            <article>
              <span className="benefit-icon">
                <IconTruck />
              </span>
              <h3>{t('benefit.ship')}</h3>
              <p>{t('benefit.shipText')}</p>
            </article>
            <article>
              <span className="benefit-icon">
                <IconCash />
              </span>
              <h3>{t('benefit.cod')}</h3>
              <p>{t('benefit.codText')}</p>
            </article>
            <article>
              <span className="benefit-icon">
                <IconReturn />
              </span>
              <h3>{t('benefit.returns')}</h3>
              <p>{t('benefit.returnsText')}</p>
            </article>
            <article>
              <span className="benefit-icon">
                <IconChat />
              </span>
              <h3>{t('benefit.service')}</h3>
              <p>{t('benefit.serviceText')}</p>
            </article>
          </div>
        </div>
      </section>
    </main>
  )
}
