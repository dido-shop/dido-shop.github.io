import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { defaultSize, formatPrice, productCover, shopImageSrc } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'
import { IconClose } from './Icons.jsx'

gsap.registerPlugin(useGSAP)

export default function VariantSheet({ product, open, onClose, onConfirm, onBuyNow }) {
  const { t, loc, lang } = useLang()
  const rootRef = useRef(null)
  const overlayRef = useRef(null)
  const panelRef = useRef(null)
  const [size, setSize] = useState(defaultSize(product))
  const [colorId, setColorId] = useState(product?.colors?.[0]?.id || '')

  useEffect(() => {
    if (!open || !product) return
    setSize(defaultSize(product))
    setColorId(product.mainColorId || product.colors?.[0]?.id || '')
  }, [open, product])

  useEffect(() => {
    if (!open) return undefined
    document.body.classList.add('sheet-locked')
    return () => document.body.classList.remove('sheet-locked')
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
      gsap.set(panel, { xPercent: -50, yPercent: -50 })
      if (open) {
        gsap.set([overlay, panel], { pointerEvents: 'auto' })
        gsap.to(overlay, { autoAlpha: 1, duration: reduce ? 0 : 0.22, ease: 'power2.out' })
        gsap.fromTo(
          panel,
          { xPercent: -50, yPercent: -50, y: 28, autoAlpha: 0, scale: 0.98 },
          { xPercent: -50, yPercent: -50, y: 0, autoAlpha: 1, scale: 1, duration: reduce ? 0 : 0.32, ease: 'power3.out' },
        )
      } else {
        gsap.to(overlay, { autoAlpha: 0, duration: reduce ? 0 : 0.18, ease: 'power2.in' })
        gsap.to(panel, {
          xPercent: -50,
          yPercent: -50,
          y: 18,
          autoAlpha: 0,
          duration: reduce ? 0 : 0.2,
          ease: 'power2.in',
          onComplete: () => gsap.set([overlay, panel], { pointerEvents: 'none' }),
        })
      }
    },
    { dependencies: [open], scope: rootRef },
  )

  if (!product) return null
  const cover = productCover(product, colorId)

  return createPortal(
    <div ref={rootRef} className="variant-sheet-root">
      <button
        ref={overlayRef}
        className="variant-sheet-overlay"
        type="button"
        tabIndex={open ? 0 : -1}
        aria-label={t('sheet.close')}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className="variant-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="variant-sheet-title"
        inert={!open}
      >
        <div className="variant-sheet-head">
          <img src={shopImageSrc(cover.image, 480)} alt={loc(product.name)} decoding="async" style={{ objectPosition: cover.focus }} />
          <div>
            <p className="eyebrow">{t('card.buy')}</p>
            <h2 id="variant-sheet-title">{loc(product.name)}</h2>
            <strong>{formatPrice(product.price, lang)}</strong>
          </div>
          <button className="icon-btn" type="button" aria-label={t('sheet.close')} onClick={onClose}>
            <IconClose />
          </button>
        </div>

        <div className="choice-block">
          <span>{t('sheet.color', { name: loc(cover.color?.name) })}</span>
          <div className="color-row">
            {product.colors.map((color) => (
              <button
                key={color.id}
                className={`color-btn${colorId === color.id ? ' is-active' : ''}`}
                type="button"
                onClick={() => setColorId(color.id)}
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
                onClick={() => setSize(option)}
              >
                {option === 'Unique' ? t('size.Unique') : option}
              </button>
            ))}
          </div>
        </div>

        <div className="variant-sheet-actions">
          <button className="btn btn-soft" type="button" onClick={() => onConfirm({ size, colorId })}>
            {t('sheet.add')}
          </button>
          <button className="btn btn-dark" type="button" onClick={() => onBuyNow?.({ size, colorId })}>
            {t('sheet.buyNow')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
