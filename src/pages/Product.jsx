import { useMemo, useState } from 'react'
import { filterProducts, formatPackageFit, formatPrice, getProduct, productCover, productFlags, shopImageSrc } from '../data/catalog.js'
import ProductCard from '../components/ProductCard.jsx'
import QtyStepper from '../components/QtyStepper.jsx'
import { useLang } from '../lib/i18n.js'

export default function Product({
  productId,
  products,
  cart,
  shopOpen = true,
  onAddToCart,
  onOpenCart,
  onSetLineQty,
  onRemoveProduct,
}) {
  const { t, loc, lang } = useLang()
  const product = getProduct(products, productId)
  const [size, setSize] = useState('')
  const [colorId, setColorId] = useState(product?.mainColorId || product?.colors?.[0]?.id || '')
  const [qty, setQty] = useState(1)
  const [error, setError] = useState('')
  const [added, setAdded] = useState(false)

  const cover = useMemo(() => (product ? productCover(product, colorId) : null), [product, colorId])

  if (!product) {
    return (
      <main className="page">
        <section className="section">
          <div className="wrap narrow">
            <h1>{t('product.missing')}</h1>
            <p>{t('product.missingText')}</p>
            <a className="btn btn-dark" href="#/boutique">
              {t('product.back')}
            </a>
          </div>
        </section>
      </main>
    )
  }

  const unavailable = product.available === false
  const locked = unavailable || shopOpen === false
  const name = loc(product.name)

  function handleAdd() {
    if (locked) return
    if (!colorId) {
      setError(t('product.pickColor'))
      return
    }
    if (!size) {
      setError(t('product.pickSize'))
      return
    }
    onAddToCart(product, size, qty, colorId)
    setError('')
    setAdded(true)
    window.clearTimeout(handleAdd.timer)
    handleAdd.timer = window.setTimeout(() => setAdded(false), 1800)
  }

  const related = filterProducts(products)
    .filter((item) => item.category === product.category && item.id !== product.id)
    .slice(0, 4)

  return (
    <main className="page product-page">
      <section className="section">
        <div className="wrap product-layout">
          <div className="product-gallery">
            <img src={shopImageSrc(cover.image, 800)} alt={name} decoding="async" style={{ objectPosition: cover.focus }} />
          </div>
          <div className="product-detail">
            <p className="eyebrow">
              {productFlags(product)[0] ? t(`flag.${productFlags(product)[0]}`) : t('product.winter')}
            </p>
            <h1>{name}</h1>
            <strong className="product-price">{formatPrice(product.price, lang)}</strong>
            <p>{loc(product.description)}</p>
            {(loc(product.material) || loc(product.cut) || loc(product.care)) && (
              <ul className="product-facts">
                {loc(product.material) && (
                  <li>
                    <span>{t('product.material')}</span>
                    <strong>{loc(product.material)}</strong>
                  </li>
                )}
                {loc(product.cut) && (
                  <li>
                    <span>{t('product.cut')}</span>
                    <strong>{loc(product.cut)}</strong>
                  </li>
                )}
                {loc(product.care) && (
                  <li>
                    <span>{t('product.care')}</span>
                    <strong>{loc(product.care)}</strong>
                  </li>
                )}
              </ul>
            )}
            <p className="muted-note">{t('product.volume', { fit: formatPackageFit(product.packageCoeff, t) })}</p>

            {unavailable && <p className="form-error">{t('product.unavailable')}</p>}
            {!unavailable && shopOpen === false && (
              <p className="form-error">{t('product.shopClosed')}</p>
            )}

            <div className="choice-block">
              <span>{t('sheet.color', { name: loc(cover.color?.name) })}</span>
              <div className="color-row">
                {product.colors.map((color) => (
                  <button
                    key={color.id}
                    className={`color-btn${colorId === color.id ? ' is-active' : ''}`}
                    type="button"
                    aria-label={loc(color.name)}
                    aria-pressed={colorId === color.id}
                    disabled={locked}
                    onClick={() => {
                      setColorId(color.id)
                      setError('')
                    }}
                  >
                    <span style={{ background: color.hex }} />
                    {loc(color.name)}
                  </button>
                ))}
              </div>
            </div>

            <div className="choice-block">
              <span>{t('sheet.size')}</span>
              <div className="size-row">
                {product.sizes.map((option) => (
                  <button
                    key={option}
                    className={`size-btn${size === option ? ' is-active' : ''}`}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      setSize(option)
                      setError('')
                    }}
                  >
                    {option === 'Unique' ? t('size.Unique') : option}
                  </button>
                ))}
              </div>
            </div>

            <div className="choice-block">
              <span>{t('qty.label')}</span>
              <QtyStepper value={qty} onChange={setQty} min={1} disabled={locked} />
            </div>

            {error && <p className="form-error">{error}</p>}

            <div className="product-actions">
              <button
                className={`btn btn-dark${added ? ' is-added' : ''}`}
                type="button"
                onClick={handleAdd}
                disabled={locked}
              >
                {unavailable
                  ? t('product.unavailableBtn')
                  : shopOpen === false
                    ? t('product.closedBtn')
                    : added
                      ? t('product.added')
                      : t('product.addQty', { count: qty })}
              </button>
              <button className="btn btn-soft" type="button" onClick={onOpenCart}>
                {t('product.viewCart')}
              </button>
            </div>
            <p className="muted-note">{t('product.payNote')}</p>
          </div>
        </div>
      </section>

      <div className="product-sticky-bar">
        <div>
          <strong>{formatPrice(product.price, lang)}</strong>
          {error && <span>{error}</span>}
        </div>
        <button
          className={`btn btn-dark${added ? ' is-added' : ''}`}
          type="button"
          onClick={handleAdd}
          disabled={locked}
        >
          {unavailable
            ? t('product.unavailableBtn')
            : shopOpen === false
              ? t('product.closedBtn')
              : added
                ? t('product.added')
                : t('product.addQty', { count: qty })}
        </button>
      </div>

      {related.length > 0 && (
        <section className="section section-soft">
          <div className="wrap">
            <div className="section-head">
              <h2>{t('product.related')}</h2>
            </div>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  cart={cart}
                  shopOpen={shopOpen}
                  onAddToCart={onAddToCart}
                  onSetLineQty={onSetLineQty}
                  onRemoveProduct={onRemoveProduct}
                  onOpenCart={onOpenCart}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
