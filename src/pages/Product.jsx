import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import {
  defaultSize,
  formatPackageFit,
  formatPrice,
  productCover,
  productFlags,
  shopImageSrc,
} from '../data/catalog.js'
import ProductCard from '../components/ProductCard.jsx'
import QtyStepper from '../components/QtyStepper.jsx'
import { useLang } from '../lib/i18n.js'

gsap.registerPlugin(useGSAP)

export default function Product({
  product,
  related = [],
  cart = [],
  loading = false,
  shopOpen = true,
  onAddToCart,
  onOpenCart,
  onSetLineQty,
  onRemoveProduct,
}) {
  const { t, loc, lang } = useLang()
  const imageRef = useRef(null)
  const [size, setSize] = useState('')
  const [colorId, setColorId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!product) return
    setColorId(product.mainColorId || product.colors?.[0]?.id || '')
    setSize(defaultSize(product))
    setError('')
  }, [product?.id])

  const cover = useMemo(() => (product ? productCover(product, colorId) : null), [product, colorId])
  const lines = cart.filter((line) => line.productId === product?.id)
  const selectedLine = lines.find((line) => line.colorId === colorId && line.size === size) || null

  useGSAP(
    () => {
      if (!imageRef.current || !cover?.image) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.fromTo(imageRef.current, { autoAlpha: 0.4 }, { autoAlpha: 1, duration: 0.28, ease: 'power2.out' })
    },
    { dependencies: [cover?.image] },
  )

  if (!product) {
    return (
      <main className="page">
        <section className="section">
          <div className="wrap narrow">
            {loading ? (
              <p className="muted-note">{t('product.loading')}</p>
            ) : (
              <>
                <h1>{t('product.missing')}</h1>
                <p>{t('product.missingText')}</p>
                <a className="btn btn-dark" href="#/boutique">
                  {t('product.back')}
                </a>
              </>
            )}
          </div>
        </section>
      </main>
    )
  }

  const unavailable = product.available === false
  const locked = unavailable || shopOpen === false
  const name = loc(product.name)
  const flag = productFlags(product)[0]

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
    onAddToCart(product, size, 1, colorId)
    setError('')
  }

  function changeQty(next) {
    if (!selectedLine) return
    if (next <= 0) {
      onSetLineQty(selectedLine.lineId, 0)
      return
    }
    onSetLineQty(selectedLine.lineId, next)
  }

  const purchase = (
    <PurchaseControl
      unavailable={unavailable}
      shopOpen={shopOpen}
      locked={locked}
      line={selectedLine}
      onAdd={handleAdd}
      onChangeQty={changeQty}
    />
  )

  return (
    <main className="page product-page">
      <section className="section product-hero">
        <div className="wrap product-layout">
          <div className="product-gallery-block">
            <div className="product-gallery">
              <img
                ref={imageRef}
                src={shopImageSrc(cover.image, 800)}
                alt={name}
                decoding="async"
                style={{ objectPosition: cover.focus }}
              />
            </div>
            <ColorChoices
              colors={product.colors}
              colorId={colorId}
              colorName={loc(cover.color?.name)}
              locked={locked}
              onPick={(id) => {
                setColorId(id)
                setError('')
              }}
            />
          </div>

          <div className="product-detail">
            <a className="product-back" href="#/boutique">
              {t('product.back')}
            </a>
            <p className="eyebrow">{flag ? t(`flag.${flag}`) : t('product.winter')}</p>
            <h1>{name}</h1>
            <strong className="product-price">{formatPrice(product.price, lang)}</strong>
            <p className="product-copy">{loc(product.description)}</p>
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
            {!unavailable && shopOpen === false && <p className="form-error">{t('product.shopClosed')}</p>}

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

            {error && <p className="form-error">{error}</p>}
            <p className="muted-note">{t('product.payNote')}</p>
          </div>
          <div className="product-buy">{purchase}</div>
        </div>
      </section>

      <div className="product-sticky-bar">
        <div className="product-sticky-copy">
          <strong>{formatPrice(product.price, lang)}</strong>
          {error ? <span>{error}</span> : <small>{size ? `${t('sheet.size')} ${size === 'Unique' ? t('size.Unique') : size}` : t('product.pickSize')}</small>}
        </div>
        <div className="product-sticky-action">{purchase}</div>
      </div>

      {related.length > 0 && (
        <section className="section section-soft product-related">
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

function ColorChoices({ colors, colorId, colorName, locked, onPick }) {
  const { t, loc } = useLang()
  return (
    <div className="choice-block product-colors">
      <span>{t('sheet.color', { name: colorName })}</span>
      <div className="color-row">
        {colors.map((color) => (
          <button
            key={color.id}
            className={`color-btn${colorId === color.id ? ' is-active' : ''}`}
            type="button"
            aria-label={loc(color.name)}
            aria-pressed={colorId === color.id}
            disabled={locked}
            onClick={() => onPick(color.id)}
          >
            <span style={{ background: color.hex }} />
            {loc(color.name)}
          </button>
        ))}
      </div>
    </div>
  )
}

function PurchaseControl({ unavailable, shopOpen, locked, line, onAdd, onChangeQty }) {
  const { t } = useLang()
  if (unavailable) {
    return (
      <button className="btn btn-dark" type="button" disabled>
        {t('product.unavailableBtn')}
      </button>
    )
  }
  if (shopOpen === false) {
    return (
      <button className="btn btn-dark" type="button" disabled>
        {t('product.closedBtn')}
      </button>
    )
  }
  if (line) {
    return <QtyStepper value={line.qty} onChange={onChangeQty} disabled={locked} />
  }
  return (
    <button className="btn btn-dark" type="button" onClick={onAdd} disabled={locked}>
      {t('card.add')}
    </button>
  )
}
