import { filterProducts, shopCategories } from '../data/catalog.js'
import ProductCard from '../components/ProductCard.jsx'
import { useLang } from '../lib/i18n.js'

export default function Boutique({
  categoryId,
  categories,
  products,
  cart,
  shopOpen = true,
  onAddToCart,
  onSetLineQty,
  onRemoveProduct,
  onOpenCart,
}) {
  const { t, loc } = useLang()
  const filters = [{ id: 'tous', name: t('shop.all') }, ...shopCategories(categories, products)]
  const active = categoryId || 'tous'
  const items = filterProducts(products, active)
  const current = filters.find((filter) => filter.id === active)
  const currentName = current?.id === 'tous' || !current ? t('shop.allTitle') : loc(current.name)

  return (
    <main className="page">
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">{t('shop.eyebrow')}</p>
          <h1>{currentName}</h1>
          <p>{t('shop.intro')}</p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="filter-row" role="tablist" aria-label={t('shop.filter')}>
            {filters.map((filter) => (
              <a
                key={filter.id}
                className={`filter-chip${active === filter.id ? ' is-active' : ''}`}
                href={filter.id === 'tous' ? '#/boutique' : `#/boutique?categorie=${filter.id}`}
              >
                {filter.id === 'tous' ? t('shop.all') : loc(filter.name)}
              </a>
            ))}
          </div>

          {items.length === 0 ? (
            <p className="empty-note">{t('shop.empty')}</p>
          ) : (
            <div className="product-grid">
              {items.map((product) => (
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
          )}
        </div>
      </section>
    </main>
  )
}
