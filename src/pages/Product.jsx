import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import {
  dateIsoFrom,
  defaultSize,
  formatDate,
  formatPackages,
  formatPrice,
  isDzPhone,
  normalizeDzPhone,
  packageCount,
  productCover,
  productFlags,
  shopImageSrc,
} from '../data/catalog.js'
import { deliveryQuote } from '../data/delivery.js'
import { getCommune, getWilaya } from '../data/locations.js'
import ProductCard from '../components/ProductCard.jsx'
import QtyStepper from '../components/QtyStepper.jsx'
import WilayaPicker from '../components/WilayaPicker.jsx'
import CommunePicker from '../components/CommunePicker.jsx'
import DeliveryChoices from '../components/DeliveryChoices.jsx'
import { navigate } from '../lib/route.js'
import { useLang } from '../lib/i18n.js'
import OrderGuardFields from '../components/OrderGuardFields.jsx'
import { cleanCustomerName, isCustomerName, MAX_NOTE } from '../data/orderGuard.js'

gsap.registerPlugin(useGSAP)

function chosenColor(product, requested) {
  if (requested && product?.colors?.some((color) => color.id === requested)) return requested
  return product?.mainColorId || product?.colors?.[0]?.id || ''
}

function chosenSize(product, requested) {
  if (requested && product?.sizes?.includes(requested)) return requested
  return defaultSize(product)
}

export default function Product({
  product,
  related = [],
  cart = [],
  loading = false,
  shopOpen = true,
  settings,
  intentColor = '',
  intentSize = '',
  openOrder = false,
  onAddToCart,
  onOpenCart,
  onSetLineQty,
  onRemoveProduct,
  onPlaceOrder,
}) {
  const { t, loc, lang } = useLang()
  const imageRef = useRef(null)
  const [size, setSize] = useState('')
  const [colorId, setColorId] = useState('')
  const [qty, setQty] = useState(1)
  const [error, setError] = useState('')
  const [added, setAdded] = useState(false)
  const [formVisible, setFormVisible] = useState(false)
  const [imageReady, setImageReady] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)

  useEffect(() => {
    if (!product) return
    setColorId(chosenColor(product, intentColor))
    setSize(chosenSize(product, intentSize))
    setQty(1)
    setError('')
    setAdded(false)
  }, [product?.id, intentColor, intentSize])

  useEffect(() => {
    if (!product || !openOrder) return undefined
    const timer = window.setTimeout(() => {
      document.getElementById('commander-piece')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [product?.id, openOrder])

  useEffect(() => {
    if (!product) {
      setFormVisible(false)
      return undefined
    }
    const form = document.getElementById('commander-piece')
    if (!form) return undefined
    const observer = new IntersectionObserver(
      ([entry]) => setFormVisible(entry.isIntersecting),
      { threshold: 0.08, rootMargin: '0px 0px -76px 0px' },
    )
    observer.observe(form)
    return () => observer.disconnect()
  }, [product?.id])

  const cover = useMemo(() => (product ? productCover(product, colorId) : null), [product, colorId])

  useEffect(() => {
    setImageReady(false)
    const node = imageRef.current
    if (node?.complete && node.naturalWidth) setImageReady(true)
  }, [cover?.image])

  useEffect(() => {
    if (!zoomOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setZoomOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoomOpen])
  const cartQty = cart
    .filter((line) => line.productId === product?.id && line.colorId === colorId && line.size === size)
    .reduce((sum, line) => sum + line.qty, 0)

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
    onAddToCart(product, size, qty, colorId)
    setError('')
    setAdded(true)
    window.clearTimeout(handleAdd.timer)
    handleAdd.timer = window.setTimeout(() => setAdded(false), 1800)
  }

  function scrollToOrder() {
    document.getElementById('commander-piece')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const addLabel = unavailable
    ? t('product.unavailableBtn')
    : shopOpen === false
      ? t('product.closedBtn')
      : added
        ? t('product.added')
        : t('product.addCart')

  return (
    <main className="page product-page">
      <section className="section product-hero">
        <div className="wrap product-layout">
          <div className="product-gallery-block">
            <div className={`product-gallery${imageReady ? '' : ' is-loading'}`}>
              <button className="product-zoom-hit" type="button" onClick={() => setZoomOpen(true)} aria-label={t('product.zoom')}>
                <img
                  ref={imageRef}
                  src={shopImageSrc(cover.image, 800)}
                  alt={name}
                  decoding="async"
                  style={{ objectPosition: cover.focus }}
                  onLoad={() => setImageReady(true)}
                />
              </button>
            </div>
            {product.colors.length > 1 && (
              <div className="product-thumbs">
                {product.colors.map((color) => (
                  <button
                    key={color.id}
                    className={`product-thumb${colorId === color.id ? ' is-active' : ''}`}
                    type="button"
                    onClick={() => {
                      setColorId(color.id)
                      setError('')
                    }}
                  >
                    <img src={shopImageSrc(color.image, 240)} alt={loc(color.name)} style={{ objectPosition: color.focus }} />
                  </button>
                ))}
              </div>
            )}
            <div className="product-colors choice-block">
              <span>{t('sheet.color', { name: loc(cover.color?.name) })}</span>
              <div className="color-row">
                {product.colors.map((color) => (
                  <button
                    key={color.id}
                    className={`color-btn${colorId === color.id ? ' is-active' : ''}`}
                    type="button"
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
          </div>

          <div className="product-detail">
            <a className="product-back" href="#/boutique">
              {t('product.back')}
            </a>
            <p className="eyebrow">{flag ? t(`flag.${flag}`) : t('product.winter')}</p>
            <h1>{name}</h1>
            <strong className="product-price">{formatPrice(product.price, lang)}</strong>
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
              <p className="muted-note">{t('product.sizeHelp')}</p>
            </div>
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
            <p className="muted-note">{t('product.payNote')}</p>

            {unavailable && <p className="form-error">{t('product.unavailable')}</p>}
            {!unavailable && shopOpen === false && <p className="form-error">{t('product.shopClosed')}</p>}

            <ProductOrderForm
              product={product}
              cover={cover}
              colorId={colorId}
              size={size}
              qty={qty}
              cartQty={cartQty}
              locked={locked}
              settings={settings}
              error={error}
              onColor={(id) => {
                setColorId(id)
                setError('')
              }}
              onSize={(value) => {
                setSize(value)
                setError('')
              }}
              onQty={setQty}
              onPlaceOrder={onPlaceOrder}
            />

            <button className={`btn btn-soft product-end-add${added ? ' is-added' : ''}`} type="button" onClick={handleAdd} disabled={locked}>
              {addLabel}
            </button>
          </div>
        </div>
      </section>

      <div className={`product-sticky-bar${formVisible ? ' is-away' : ''}`} aria-hidden={formVisible} inert={formVisible}>
        <button className={`btn btn-soft${added ? ' is-added' : ''}`} type="button" onClick={handleAdd} disabled={locked}>
          {addLabel}
        </button>
        <button className="btn btn-dark" type="button" onClick={scrollToOrder} disabled={locked}>
          {t('product.buyNow')}
        </button>
      </div>

      {zoomOpen && (
        <div
          className="product-zoom"
          role="dialog"
          aria-modal="true"
          aria-label={t('product.zoom')}
          onClick={(event) => {
            if (event.target === event.currentTarget) setZoomOpen(false)
          }}
        >
          <button className="product-zoom-close" type="button" onClick={() => setZoomOpen(false)}>
            {t('sheet.close')}
          </button>
          <img src={shopImageSrc(cover.image, 1400)} alt={name} style={{ objectPosition: cover.focus }} />
        </div>
      )}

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

function ProductOrderForm({
  product,
  cover,
  colorId,
  size,
  qty,
  cartQty,
  locked,
  settings,
  error,
  onColor,
  onSize,
  onQty,
  onPlaceOrder,
}) {
  const { t, loc, lang } = useLang()
  const [form, setForm] = useState({
    name: '',
    phone: '',
    wilaya: '',
    commune: '',
    delivery: 'home',
    note: '',
    website: '',
  })
  const [startedAt] = useState(() => Date.now())
  const [consent, setConsent] = useState(false)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const wilaya = getWilaya(form.wilaya)
  const commune = getCommune(form.wilaya, form.commune)
  const subtotal = product.price * qty
  const packages = packageCount([{ product, qty }])
  const quotedDelivery = deliveryQuote(form.wilaya, form.delivery, packages)
  const deliveryPrice = quotedDelivery ?? 0
  const total = subtotal + deliveryPrice
  const detailsReady = Boolean(form.name.trim() && isDzPhone(form.phone) && wilaya && commune)
  const confirmReady = detailsReady && consent && quotedDelivery != null && !locked && Boolean(size)

  function update(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'wilaya' ? { commune: '' } : {}),
    }))
    setFormError('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (locked) {
      setFormError(settings?.shopOpen === false ? t('checkout.errClosed') : t('product.unavailable'))
      return
    }
    if (!size) {
      setFormError(t('product.pickSize'))
      return
    }
    if (!form.name.trim() || !wilaya || !commune) {
      setFormError(t('checkout.errDetails'))
      return
    }
    if (!isCustomerName(form.name)) {
      setFormError(t('checkout.errName'))
      return
    }
    if (form.note.trim().length > MAX_NOTE) {
      setFormError(t('checkout.errNote'))
      return
    }
    if (!isDzPhone(form.phone)) {
      setFormError(t('checkout.errPhone'))
      return
    }
    if (quotedDelivery == null) {
      setFormError(wilaya ? t('checkout.modeUnavailable') : t('checkout.needWilayaPrice'))
      return
    }
    if (!consent) {
      setFormError(t('checkout.errConsent'))
      return
    }
    if (submitting || !onPlaceOrder) return

    const order = {
      customer: cleanCustomerName(form.name),
      consent: true,
      website: form.website,
      startedAt,
      phone: normalizeDzPhone(form.phone),
      wilayaCode: wilaya.code,
      wilaya: wilaya.name,
      commune: commune.name,
      delivery: form.delivery === 'home' ? 'À domicile' : 'Au bureau',
      note: form.note.trim(),
      items: [
        {
          productId: product.id,
          colorId: cover.color?.id || '',
          name: product.name,
          size,
          color: cover.color?.name || '',
          qty,
          price: product.price,
          image: shopImageSrc(cover.image, 240),
        },
      ],
      subtotal,
      packages,
      deliveryPrice,
      total,
      status: 'Nouvelle',
      date: formatDate(new Date(), lang),
      dateIso: dateIsoFrom(new Date()),
    }

    setSubmitting(true)
    Promise.resolve(onPlaceOrder(order))
      .then((saved) => {
        if (saved === false) return
        navigate('/commande/confirmation')
      })
      .finally(() => setSubmitting(false))
  }

  return (
    <form className="checkout-form product-order-form" id="commander-piece" onSubmit={handleSubmit}>
      <div className="product-order-head">
        <p className="eyebrow">{t('checkout.eyebrow')}</p>
        <h2>{t('product.orderTitle')}</h2>
        <p>{t('product.orderIntro')}</p>
      </div>

      <div className="product-variant-panel">
        <div className="choice-block">
          <span>{t('sheet.color', { name: loc(cover.color?.name) })}</span>
          <div className="color-row">
            {product.colors.map((color) => (
              <button
                key={color.id}
                className={`color-btn${colorId === color.id ? ' is-active' : ''}`}
                type="button"
                aria-pressed={colorId === color.id}
                disabled={locked}
                onClick={() => onColor(color.id)}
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
                onClick={() => onSize(option)}
              >
                {option === 'Unique' ? t('size.Unique') : option}
              </button>
            ))}
          </div>
        </div>
        <div className="choice-block">
          <span>{t('qty.label')}</span>
          <QtyStepper value={qty} onChange={onQty} min={1} disabled={locked} />
        </div>
        {cartQty > 0 && <p className="product-in-cart">{t('product.inCart', { count: cartQty })}</p>}
        {error && <p className="form-error">{error}</p>}
      </div>

      <div className="product-order-totals">
        <div className="summary-row">
          <span>{t('cart.subtotal')}</span>
          <strong>{formatPrice(subtotal, lang)}</strong>
        </div>
        <div className="summary-row">
          <span>{t('cart.packages')}</span>
          <strong>{formatPackages(packages, t)}</strong>
        </div>
        <div className="summary-row">
          <span>{t('checkout.delivery')}</span>
          <strong>{quotedDelivery == null ? t('checkout.unavailableShort') : formatPrice(deliveryPrice, lang)}</strong>
        </div>
        <div className="summary-row total">
          <span>{t('checkout.total')}</span>
          <strong>{quotedDelivery == null ? t('checkout.unavailableShort') : formatPrice(total, lang)}</strong>
        </div>
      </div>

      {locked && (
        <p className="form-error">{settings?.shopOpen === false ? t('checkout.errClosed') : t('product.unavailable')}</p>
      )}
      <label>
        {t('checkout.name')}
        <input value={form.name} onChange={(event) => update('name', event.target.value)} autoComplete="name" disabled={locked} />
      </label>
      <label>
        {t('checkout.phone')}
        <input
          className="phone-ltr"
          dir="ltr"
          value={form.phone}
          onChange={(event) => update('phone', event.target.value)}
          inputMode="tel"
          autoComplete="tel"
          placeholder="05 XX XX XX XX"
          disabled={locked}
        />
      </label>
      <WilayaPicker value={form.wilaya} onChange={(code) => update('wilaya', code)} />
      <CommunePicker wilayaCode={form.wilaya} value={form.commune} onChange={(name) => update('commune', name)} />
      <DeliveryChoices
        wilayaCode={form.wilaya}
        value={form.delivery}
        packages={packages}
        disabled={locked}
        onChange={(mode) => update('delivery', mode)}
      />
      <label>
        {t('checkout.note')}
        <textarea rows="2" maxLength={MAX_NOTE} value={form.note} onChange={(event) => update('note', event.target.value)} disabled={locked} />
      </label>
      <OrderGuardFields website={form.website} onWebsite={(value) => update('website', value)} />
      <div className="consent-box">
        <span className="field-label">{t('checkout.consentTitle')}</span>
        <p className="consent-copy">{t('checkout.consentCopy')}</p>
        <button
          className={`consent-check${consent ? ' is-on' : ''}`}
          type="button"
          role="checkbox"
          aria-checked={consent}
          disabled={locked}
          onClick={() => {
            setConsent((value) => !value)
            setFormError('')
          }}
        >
          <span className="flag-box" aria-hidden="true" />
          <span>{t('checkout.consentCheck')}</span>
        </button>
        <p className="consent-copy">{t('checkout.consentNeed')}</p>
      </div>
      {formError && <p className="form-error">{formError}</p>}
      {!confirmReady && !locked && <p className="muted-note">{t('checkout.needComplete')}</p>}
      <button className="btn btn-dark" type="submit" disabled={!confirmReady || submitting}>
        {submitting ? t('checkout.sending') : t('checkout.confirm')}
      </button>
      <p className="muted-note">{t('product.orderOnly')}</p>
    </form>
  )
}
