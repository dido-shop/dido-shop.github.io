import { useRef, useState } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { formatPrice, productCover, productFlags, shopImageSrc } from '../data/catalog.js'
import { navigate } from '../lib/route.js'
import { useLang } from '../lib/i18n.js'
import QtyStepper from './QtyStepper.jsx'
import VariantSheet from './VariantSheet.jsx'

gsap.registerPlugin(useGSAP)

export default function ProductCard({
  product,
  cart = [],
  shopOpen = true,
  onAddToCart,
  onSetLineQty,
  onRemoveProduct,
  onOpenCart,
}) {
  const { t, loc, lang } = useLang()
  const [sheetOpen, setSheetOpen] = useState(false)
  const actionsRef = useRef(null)
  const cover = productCover(product)
  const flags = productFlags(product).slice(0, 2)
  const lines = cart.filter((line) => line.productId === product.id)
  const qty = lines.reduce((sum, line) => sum + line.qty, 0)
  const selected = qty > 0
  const canAdd = shopOpen !== false
  const name = loc(product.name)

  useGSAP(
    () => {
      const node = actionsRef.current?.querySelector('.card-action-swap')
      if (!node) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.fromTo(node, { autoAlpha: 0, y: 8, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.28, ease: 'power2.out' })
    },
    { dependencies: [selected], scope: actionsRef },
  )

  function changeQty(next) {
    if (lines.length !== 1) return
    if (next <= 0) {
      onRemoveProduct(product.id)
      return
    }
    onSetLineQty(lines[0].lineId, next)
  }

  return (
    <article className={`product-card${selected ? ' is-selected' : ''}`}>
      <a className="product-media" href={`#/produit/${product.id}`} aria-label={t('card.view', { name })}>
        {flags.length > 0 && (
          <span className="badge-stack">
            {flags.map((flag) => (
              <span className="badge" key={flag}>
                {t(`flag.${flag}`)}
              </span>
            ))}
          </span>
        )}
        <img src={shopImageSrc(cover.image, 480)} alt={name} loading="lazy" decoding="async" style={{ objectPosition: cover.focus }} />
      </a>
      <div className="product-body">
        <h3>
          <a href={`#/produit/${product.id}`}>{name}</a>
        </h3>
        <p>{loc(product.blurb)}</p>
        <strong>{formatPrice(product.price, lang)}</strong>
        <div className="card-actions" ref={actionsRef}>
          {selected && lines.length === 1 ? (
            <div className="card-action-swap card-selected-qty">
              <QtyStepper value={qty} onChange={changeQty} />
            </div>
          ) : selected ? (
            <button className="btn btn-soft card-action-swap" type="button" onClick={onOpenCart}>
              {t('card.inCart', { count: qty })}
            </button>
          ) : (
            <button
              className="btn btn-soft card-action-swap"
              type="button"
              disabled={!canAdd}
              onClick={() => setSheetOpen(true)}
            >
              {canAdd ? t('card.buy') : t('card.closed')}
            </button>
          )}
        </div>
      </div>
      {canAdd && (
        <VariantSheet
          product={product}
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          onConfirm={({ size, colorId }) => {
            onAddToCart(product, size, 1, colorId)
            setSheetOpen(false)
          }}
          onBuyNow={({ size, colorId }) => {
            setSheetOpen(false)
            navigate(`/produit/${product.id}?couleur=${encodeURIComponent(colorId)}&taille=${encodeURIComponent(size)}&commander=1`)
          }}
        />
      )}
    </article>
  )
}
