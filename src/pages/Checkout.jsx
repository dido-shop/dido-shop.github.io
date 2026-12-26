import { useMemo, useState } from 'react'
import {
  dateIsoFrom,
  formatDate,
  formatPackages,
  formatPrice,
  getProduct,
  isDzPhone,
  nextOrderId,
  normalizeDzPhone,
  packageCount,
  productCover,
  shopImageSrc,
} from '../data/catalog.js'
import { deliveryQuote } from '../data/delivery.js'
import { getCommune, getWilaya } from '../data/locations.js'
import { navigate } from '../lib/route.js'
import { useLang } from '../lib/i18n.js'
import WilayaPicker from '../components/WilayaPicker.jsx'
import CommunePicker from '../components/CommunePicker.jsx'
import DeliveryChoices from '../components/DeliveryChoices.jsx'
import QtyStepper from '../components/QtyStepper.jsx'
import { IconTrash } from '../components/Icons.jsx'
import OrderGuardFields from '../components/OrderGuardFields.jsx'
import { cleanCustomerName, isCustomerName, MAX_NOTE } from '../data/orderGuard.js'

export default function Checkout({
  cart,
  products,
  orders = [],
  settings,
  onPlaceOrder,
  onSetLineQty,
  onRemove,
  onUpdateVariant,
  onDuplicate,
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
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const lines = useMemo(
    () =>
      cart
        .map((line) => {
          const product = getProduct(products, line.productId)
          if (!product) return null
          return { ...line, product, cover: productCover(product, line.colorId) }
        })
        .filter(Boolean),
    [cart, products],
  )

  const availableLines = lines.filter((line) => line.product.available !== false)
  const unavailableLines = lines.filter((line) => line.product.available === false)
  const subtotal = availableLines.reduce((sum, line) => sum + line.product.price * line.qty, 0)
  const packages = packageCount(availableLines)
  const wilaya = getWilaya(form.wilaya)
  const commune = getCommune(form.wilaya, form.commune)
  const quotedDelivery = deliveryQuote(form.wilaya, form.delivery, packages)
  const deliveryPrice = quotedDelivery ?? 0
  const total = subtotal + deliveryPrice
  const detailsReady = Boolean(form.name.trim() && isDzPhone(form.phone) && wilaya && commune)
  const confirmReady =
    detailsReady && consent && quotedDelivery != null && unavailableLines.length === 0 && settings?.shopOpen !== false

  function update(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'wilaya' ? { commune: '' } : {}),
    }))
    setError('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (settings.shopOpen === false) {
      setError(t('checkout.errClosed'))
      return
    }
    if (lines.length === 0) {
      setError(t('checkout.errEmpty'))
      return
    }
    if (unavailableLines.length > 0) {
      setError(t('checkout.errUnavailable'))
      return
    }
    if (!form.name.trim() || !wilaya || !commune) {
      setError(t('checkout.errDetails'))
      return
    }
    if (!isCustomerName(form.name)) {
      setError(t('checkout.errName'))
      return
    }
    if (form.note.trim().length > MAX_NOTE) {
      setError(t('checkout.errNote'))
      return
    }
    if (!isDzPhone(form.phone)) {
      setError(t('checkout.errPhone'))
      return
    }
    if (quotedDelivery == null) {
      setError(wilaya ? t('checkout.modeUnavailable') : t('checkout.needWilayaPrice'))
      return
    }
    if (!consent) {
      setError(t('checkout.errConsent'))
      return
    }

    const order = {
      id: nextOrderId(orders || []),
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
      items: availableLines.map((line) => ({
        productId: line.product.id,
        colorId: line.colorId,
        name: line.product.name,
        size: line.size,
        color: line.cover.color?.name || '',
        qty: line.qty,
        price: line.product.price,
        image: shopImageSrc(line.cover.image, 240),
      })),
      subtotal,
      packages,
      deliveryPrice,
      total,
      status: 'Nouvelle',
      date: formatDate(new Date(), lang),
      dateIso: dateIsoFrom(new Date()),
    }

    if (submitting) return
    setSubmitting(true)
    Promise.resolve(onPlaceOrder(order))
      .then((saved) => {
        if (saved === false) return
        navigate('/commande/confirmation')
      })
      .finally(() => setSubmitting(false))
  }

  if (lines.length === 0) {
    return (
      <main className="page">
        <section className="section">
          <div className="wrap empty-panel">
            <h1>{t('checkout.empty')}</h1>
            <a className="btn btn-dark" href="#/boutique">
              {t('checkout.shop')}
            </a>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="page checkout-page">
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">{t('checkout.eyebrow')}</p>
          <h1>{t('checkout.title')}</h1>
          <p>{t('checkout.intro')}</p>
        </div>
      </section>

      <section className="section">
        <div className="wrap checkout-layout">
          <form className="checkout-form" onSubmit={handleSubmit}>
            <div className="checkout-steps">
              <span className="is-active">{t('checkout.step1')}</span>
              <span className={form.wilaya && form.commune ? 'is-active' : ''}>{t('checkout.step2')}</span>
              <span className={confirmReady ? 'is-active' : ''}>{t('checkout.step3')}</span>
            </div>

            {settings.shopOpen === false && <p className="form-error">{t('checkout.errClosed')}</p>}
            {unavailableLines.length > 0 && (
              <p className="form-error">{t('checkout.errUnavailable')}</p>
            )}

            <label>
              {t('checkout.name')}
              <input value={form.name} onChange={(event) => update('name', event.target.value)} autoComplete="name" />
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
              />
            </label>

            <WilayaPicker value={form.wilaya} onChange={(code) => update('wilaya', code)} />
            <CommunePicker
              wilayaCode={form.wilaya}
              value={form.commune}
              onChange={(name) => update('commune', name)}
            />

            <DeliveryChoices
              wilayaCode={form.wilaya}
              value={form.delivery}
              packages={packages}
              onChange={(mode) => update('delivery', mode)}
            />

            <label>
              {t('checkout.note')}
              <textarea rows="2" maxLength={MAX_NOTE} value={form.note} onChange={(event) => update('note', event.target.value)} />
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
                onClick={() => {
                  setConsent((value) => !value)
                  setError('')
                }}
              >
                <span className="flag-box" aria-hidden="true" />
                <span>{t('checkout.consentCheck')}</span>
              </button>
              <p className="consent-copy">{t('checkout.consentNeed')}</p>
            </div>

            {error && <p className="form-error">{error}</p>}

            {!confirmReady && <p className="muted-note">{t('checkout.needComplete')}</p>}
            <button className="btn btn-dark" type="submit" disabled={!confirmReady || submitting}>
              {submitting ? t('checkout.sending') : t('checkout.confirm')}
            </button>
          </form>

          <aside className="summary-card checkout-summary">
            <h2>{t('checkout.yourOrder')}</h2>
            {lines.map((line) => (
              <article className="checkout-line" key={line.lineId}>
                <div className="summary-item">
                  <img src={shopImageSrc(line.cover.image, 240)} alt={loc(line.product.name)} loading="lazy" decoding="async" style={{ objectPosition: line.cover.focus }} />
                  <div>
                    <strong>{loc(line.product.name)}</strong>
                    <span>{formatPrice(line.product.price * line.qty, lang)}</span>
                  </div>
                  <button
                    className="remove-btn"
                    type="button"
                    aria-label={t('cart.removeItem', { name: loc(line.product.name) })}
                    onClick={() => onRemove(line.lineId)}
                  >
                    <IconTrash />
                    {t('cart.remove')}
                  </button>
                </div>

                {line.product.available === false && <p className="form-error">{t('cart.unavailable')}</p>}

                <div className="choice-block">
                  <span>{t('sheet.color', { name: loc(line.cover.color?.name) })}</span>
                  <div className="color-row">
                    {line.product.colors.map((color) => (
                      <button
                        key={color.id}
                        className={`color-btn${line.colorId === color.id ? ' is-active' : ''}`}
                        type="button"
                        disabled={line.product.available === false}
                        onClick={() => onUpdateVariant(line.lineId, { colorId: color.id })}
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
                    {line.product.sizes.map((size) => (
                      <button
                        key={size}
                        className={`size-btn${line.size === size ? ' is-active' : ''}`}
                        type="button"
                        disabled={line.product.available === false}
                        onClick={() => onUpdateVariant(line.lineId, { size })}
                      >
                        {size === 'Unique' ? t('size.Unique') : size}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="checkout-line-actions">
                  <QtyStepper value={line.qty} onChange={(qty) => onSetLineQty(line.lineId, qty)} />
                  <button className="btn btn-soft" type="button" onClick={() => onDuplicate(line.lineId)}>
                    {t('checkout.duplicate')}
                  </button>
                </div>
              </article>
            ))}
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
          </aside>
        </div>
      </section>
    </main>
  )
}
