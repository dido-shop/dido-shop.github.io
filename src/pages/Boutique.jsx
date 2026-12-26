import ProductCard from '../components/ProductCard.jsx'
import Pager from '../components/Pager.jsx'
import { navigate } from '../lib/route.js'
import { withPage } from '../lib/useApi.js'
import { useEffect, useMemo, useState } from 'react'
import { useLang } from '../lib/i18n.js'

export default function Boutique({
  categoryId,
  categories = [],
  page = 1,
  pageCount = 1,
  products,
  query = '',
  sort = '',
  cart,
  shopOpen = true,
  onAddToCart,
  onSetLineQty,
  onRemoveProduct,
  onOpenCart,
}) {
  const { t, loc } = useLang()
  const filters = [{ id: 'tous', name: t('shop.all') }, ...categories]
  const active = categoryId || 'tous'
  const [draft, setDraft] = useState(query)
  const items = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const listed = needle
      ? products.filter((product) => `${loc(product.name)} ${loc(product.blurb)}`.toLowerCase().includes(needle))
      : products
    const next = [...listed]
    if (sort === 'prix-asc') next.sort((left, right) => left.price - right.price)
    if (sort === 'prix-desc') next.sort((left, right) => right.price - left.price)
    if (sort === 'nom') next.sort((left, right) => loc(left.name).localeCompare(loc(right.name), 'fr'))
    return next
  }, [products, query, sort, loc])
  const current = filters.find((filter) => filter.id === active)
  const currentName = !current || current.id === 'tous' ? t('shop.allTitle') : loc(current.name)

  useEffect(() => {
    setDraft(query)
  }, [query])

  function shopHref(next = {}) {
    const params = new URLSearchParams()
    const category = next.category ?? active
    const nextQuery = next.query ?? query
    const nextSort = next.sort ?? sort
    if (category && category !== 'tous') params.set('categorie', category)
    if (nextQuery) params.set('q', nextQuery)
    if (nextSort) params.set('tri', nextSort)
    const text = params.toString()
    return text ? `/boutique?${text}` : '/boutique'
  }

  useEffect(() => {
    if (pageCount > 0 && page > pageCount) {
      const params = new URLSearchParams()
      if (active !== 'tous') params.set('categorie', active)
      if (query) params.set('q', query)
      if (sort) params.set('tri', sort)
      navigate(withPage('/boutique', params, pageCount))
    }
  }, [page, pageCount, active, query, sort])

  return (
    <main className="page">
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">{t('shop.eyebrow')}</p>
          <h1>{currentName}</h1>
          <p>{t('shop.intro')}</p>
          <form
            className="shop-search"
            onSubmit={(event) => {
              event.preventDefault()
              navigate(shopHref({ query: draft.trim() }))
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t('shop.search')}
              aria-label={t('shop.search')}
            />
            <button className="btn btn-dark" type="submit">
              {t('shop.searchBtn')}
            </button>
          </form>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="filter-row" role="tablist" aria-label={t('shop.filter')}>
            {filters.map((filter) => (
              <a
                key={filter.id}
                className={`filter-chip${active === filter.id ? ' is-active' : ''}`}
                href={`#${shopHref({ category: filter.id })}`}
              >
                {filter.id === 'tous' ? t('shop.all') : loc(filter.name)}
              </a>
            ))}
          </div>
          <div className="filter-row shop-sort" role="group" aria-label={t('shop.sort')}>
            {[
              ['', t('shop.sortDefault')],
              ['prix-asc', t('shop.sortPriceAsc')],
              ['prix-desc', t('shop.sortPriceDesc')],
              ['nom', t('shop.sortName')],
            ].map(([id, label]) => (
              <a key={id || 'default'} className={`filter-chip${sort === id ? ' is-active' : ''}`} href={`#${shopHref({ sort: id })}`}>
                {label}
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
          <Pager
            page={page}
            pageCount={pageCount}
            onPage={(next) => {
              const params = new URLSearchParams()
              if (active !== 'tous') params.set('categorie', active)
              if (query) params.set('q', query)
              if (sort) params.set('tri', sort)
              navigate(withPage('/boutique', params, next))
            }}
          />
        </div>
      </section>
    </main>
  )
}
