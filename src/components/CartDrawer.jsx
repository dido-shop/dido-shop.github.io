import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { formatPackages, formatPrice, getProduct, packageCount, productCover, shopImageSrc } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'
import { IconClose, IconTrash } from './Icons.jsx'
import QtyStepper from './QtyStepper.jsx'

gsap.registerPlugin(useGSAP)

export default function CartDrawer({
  open,
  cart,
  products,
  settings,
  onClose,
  onSetLineQty,
  onRemove,
  onUpdateVariant,
}) {
  const { t, loc, lang, dir } = useLang()
  const rootRef = useRef(null)
  const overlayRef = useRef(null)
  const panelRef = useRef(null)
  const dirRef = useRef(dir)

  const lines = cart
    .map((line) => {
      const product = getProduct(products, line.productId)
      if (!product) return null
      const cover = productCover(product, line.colorId)
      return { ...line, product, cover }
    })
    .filter(Boolean)

  const availableLines = lines.filter((line) => line.product.available !== false)
  const subtotal = availableLines.reduce((sum, line) => sum + line.product.price * line.qty, 0)
  const packages = packageCount(availableLines)
  const hasUnavailable = lines.some((line) => line.product.available === false)
  const shopClosed = settings.shopOpen === false

  useEffect(() => {
    document.body.classList.toggle('cart-locked', open)
    return () => document.body.classList.remove('cart-locked')
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useGSAP(
    () => {
      const overlay = overlayRef.current
      const panel = panelRef.current
      if (!overlay || !panel) return

      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const duration = reduce ? 0 : 0.4
      const rtl = dir === 'rtl'
      const closed = rtl ? '-104%' : '104%'
      const from = rtl ? -18 : 18
      const directionChanged = dirRef.current !== dir
      dirRef.current = dir

      if (directionChanged) {
        gsap.killTweensOf([overlay, panel])
        gsap.set(overlay, { autoAlpha: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none' })
        gsap.set(panel, { x: open ? 0 : closed, pointerEvents: open ? 'auto' : 'none' })
        return
      }

      if (open) {
        gsap.set([overlay, panel], { pointerEvents: 'auto' })
        gsap.to(overlay, { autoAlpha: 1, duration: duration * 0.7, ease: 'power2.out' })
        gsap.to(panel, { x: 0, duration, ease: 'power3.out' })
        gsap.fromTo(
          panel.querySelectorAll('.cart-drawer-line, .cart-drawer-empty, .cart-drawer-foot'),
          { x: from, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: reduce ? 0 : 0.28, stagger: reduce ? 0 : 0.05, delay: reduce ? 0 : 0.1, ease: 'power2.out' },
        )
      } else {
        gsap.to(overlay, { autoAlpha: 0, duration: reduce ? 0 : 0.22, ease: 'power2.in' })
        gsap.to(panel, {
          x: closed,
          duration: reduce ? 0 : 0.3,
          ease: 'power2.in',
          onComplete: () => gsap.set([overlay, panel], { pointerEvents: 'none' }),
        })
      }
    },
    { dependencies: [open, dir], scope: rootRef },
  )

  return (
    <div ref={rootRef} className="cart-drawer-root">
      <button
        ref={overlayRef}
        className="cart-drawer-overlay"
        type="button"
        tabIndex={open ? 0 : -1}
        aria-label={t('cart.close')}
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        className="cart-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        inert={!open}
      >
        <div className="cart-drawer-head">
          <div>
            <p className="eyebrow">{t('cart.eyebrow')}</p>
            <h2 id="cart-drawer-title">{t('cart.title')}</h2>
          </div>
          <button className="icon-btn" type="button" aria-label={t('cart.close')} onClick={onClose}>
            <IconClose />
          </button>
        </div>

        <div className="cart-drawer-body">
          {lines.length === 0 ? (
            <div className="cart-drawer-empty">
              <h3>{t('cart.emptyTitle')}</h3>
              <p>{t('cart.emptyText')}</p>
              <a className="btn btn-dark" href="#/boutique" onClick={onClose}>
                {t('cart.shop')}
              </a>
            </div>
          ) : (
            lines.map((line) => {
              const unavailable = line.product.available === false
              const name = loc(line.product.name)
              return (
                <article className="cart-drawer-line" key={line.lineId}>
                  <img src={shopImageSrc(line.cover.image, 240)} alt={name} loading="lazy" decoding="async" style={{ objectPosition: line.cover.focus }} />
                  <div>
                    <div className="cart-line-top">
                      <h3>{name}</h3>
                      <button
                        className="remove-btn"
                        type="button"
                        aria-label={t('cart.removeItem', { name })}
                        onClick={() => onRemove(line.lineId)}
                      >
                        <IconTrash />
                        {t('cart.remove')}
                      </button>
                    </div>
                    {unavailable && <p className="form-error">{t('cart.unavailable')}</p>}
                    <div className="cart-variant-row" role="group" aria-label={t('cart.colorOf', { name })}>
                      {line.product.colors.map((color) => (
                        <button
                          key={color.id}
                          className={`color-btn${line.colorId === color.id ? ' is-active' : ''}`}
                          type="button"
                          disabled={unavailable}
                          onClick={() => onUpdateVariant(line.lineId, { colorId: color.id })}
                        >
                          <span style={{ background: color.hex }} />
                          {loc(color.name)}
                        </button>
                      ))}
                    </div>
                    <div className="cart-variant-row" role="group" aria-label={t('cart.sizeOf', { name })}>
                      {line.product.sizes.map((size) => (
                        <button
                          key={size}
                          className={`size-btn${line.size === size ? ' is-active' : ''}`}
                          type="button"
                          disabled={unavailable}
                          onClick={() => onUpdateVariant(line.lineId, { size })}
                        >
                          {size === 'Unique' ? t('size.Unique') : size}
                        </button>
                      ))}
                    </div>
                    <strong>{formatPrice(line.product.price, lang)}</strong>
                    <QtyStepper value={line.qty} onChange={(qty) => onSetLineQty(line.lineId, qty)} />
                  </div>
                </article>
              )
            })
          )}
        </div>

        {lines.length > 0 && (
          <div className="cart-drawer-foot">
            <div className="summary-row">
              <span>{t('cart.subtotal')}</span>
              <strong>{formatPrice(subtotal, lang)}</strong>
            </div>
            <div className="summary-row">
              <span>{t('cart.packages')}</span>
              <strong>{formatPackages(packages, t)}</strong>
            </div>
            <p>
              {t('cart.deliveryHint', {
                home: formatPrice(settings.homePrice, lang),
                desk: formatPrice(settings.deskPrice, lang),
              })}
            </p>
            {hasUnavailable && <p className="form-error">{t('cart.removeUnavailable')}</p>}
            {shopClosed && <p className="form-error">{t('cart.shopClosed')}</p>}
            {hasUnavailable || shopClosed ? (
              <button className="btn btn-dark" type="button" disabled>
                {t('cart.checkout')}
              </button>
            ) : (
              <a className="btn btn-dark" href="#/commande" onClick={onClose}>
                {t('cart.checkout')}
              </a>
            )}
            <button className="btn btn-soft" type="button" onClick={onClose}>
              {t('cart.continue')}
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
