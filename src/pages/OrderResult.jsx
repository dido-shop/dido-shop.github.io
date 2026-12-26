import { useEffect, useRef, useState } from 'react'
import { deliveryKey, formatPrice, productCover, shopImageSrc } from '../data/catalog.js'
import { orderDeliveryPrice } from '../data/delivery.js'
import { orderCommuneLabel, orderWilayaLabel } from '../data/locations.js'
import { callApi } from '../lib/api.js'
import { useLang } from '../lib/i18n.js'
import { isolateLtr } from '../components/PhoneText.jsx'

export default function OrderResult({ order, lookup = false }) {
  const { t, loc, lang } = useLang()
  const [current, setCurrent] = useState(order)
  const loadedLang = useRef(lang)

  useEffect(() => {
    setCurrent(order)
  }, [order])

  useEffect(() => {
    if (!order?.id || !order?.phone) return undefined
    if (loadedLang.current === lang) return undefined
    loadedLang.current = lang
    let cancelled = false
    callApi('shop.order.receipt', { id: order.id, phone: order.phone }).then((result) => {
      if (!cancelled && result.ok && result.payload?.order) setCurrent(result.payload.order)
    })
    return () => {
      cancelled = true
    }
  }, [lang, order?.id, order?.phone])

  const needsImages = Boolean(current?.items?.some((item) => !item.image && item.productId))

  useEffect(() => {
    if (!needsImages) return undefined
    const productIds = [...new Set((current?.items || []).map((item) => item.productId).filter(Boolean))]
    if (!productIds.length) return undefined
    let cancelled = false
    callApi('shop.cart', { productIds }).then((result) => {
      if (cancelled || !result.ok) return
      const products = Array.isArray(result.payload?.products) ? result.payload.products : []
      const byId = new Map(products.map((product) => [product.id, product]))
      setCurrent((orderView) => {
        if (!orderView) return orderView
        return {
          ...orderView,
          items: (orderView.items || []).map((item) => {
            const product = byId.get(item.productId)
            if (!product) return item
            return { ...item, image: item.image || shopImageSrc(productCover(product, item.colorId).image, 240) }
          }),
        }
      })
    })
    return () => {
      cancelled = true
    }
  }, [current?.id, needsImages])

  const view = current || order
  const packages = Number(view?.packages || 1)
  const subtotal = Number(view?.subtotal || 0)
  const quotedDelivery = view ? orderDeliveryPrice(view, packages) : null
  const deliveryPrice = quotedDelivery ?? Number(view?.deliveryPrice || 0)
  const total = quotedDelivery == null ? Number(view?.total || subtotal) : subtotal + deliveryPrice

  if (!view) {
    return (
      <main className="page result-page">
        <section className="result-empty">
          <div className="wrap result-empty-inner">
            <p className="eyebrow">{t('result.eyebrow')}</p>
            <h1>{t('result.none')}</h1>
            <p>{t('result.noneText')}</p>
            <a className="btn btn-dark" href="#/boutique">
              {t('cart.shop')}
            </a>
            <a className="btn btn-soft" href="#/commande/suivi">
              {t('lookup.title')}
            </a>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="page result-page">
      <section className="result-hero">
        <div className="wrap result-hero-inner">
          <p className="eyebrow">{lookup ? t('lookup.eyebrow') : t('result.received')}</p>
          <h1>{lookup ? view.id : t('result.thanks', { name: view.customer })}</h1>
          <p>{lookup ? t('lookup.found', { status: view.status ? t(`status.${view.status}`) : t('status.Nouvelle') }) : t('result.noted', { id: view.id, phone: isolateLtr(view.phone) })}</p>
        </div>
      </section>

      <section className="result-body">
        <div className="wrap result-stack">
          <div className="result-grid">
            <div>
              <span>{t('result.wilaya')}</span>
              <strong>{orderWilayaLabel(view, lang)}</strong>
            </div>
            <div>
              <span>{t('result.delivery')}</span>
              <strong>{t(`delivery.${deliveryKey(view.delivery)}`)}</strong>
            </div>
            <div>
              <span>{t('result.commune')}</span>
              <strong>{orderCommuneLabel(view, lang)}</strong>
            </div>
            <div>
              <span>{t('result.payment')}</span>
              <strong>{t('result.cod')}</strong>
            </div>
          </div>

          <div className="result-summary">
            {(view.items || []).map((item) => (
              <div className="summary-row result-item" key={`${loc(item.name)}-${item.size}-${loc(item.color)}`}>
                <span className="result-item-main">
                  {item.image ? <img src={item.image} alt="" /> : null}
                  <span>
                    {loc(item.name)}
                    {loc(item.color) ? ` · ${loc(item.color)}` : ''} · {item.size} × {item.qty}
                  </span>
                </span>
                <strong>{formatPrice(item.price * item.qty, lang)}</strong>
              </div>
            ))}
            {view.packages ? (
              <div className="summary-row">
                <span>{t('result.packages')}</span>
                <strong>{view.packages}</strong>
              </div>
            ) : null}
            <div className="summary-row">
              <span>{t('result.delivery')}</span>
              <strong>{formatPrice(deliveryPrice, lang)}</strong>
            </div>
            <div className="summary-row total">
              <span>{t('result.total')}</span>
              <strong>{formatPrice(total, lang)}</strong>
            </div>
          </div>

          <a className="btn btn-dark" href="#/boutique">
            {t('result.continue')}
          </a>
          <a className="btn btn-soft" href="#/commande/suivi">
            {t('lookup.title')}
          </a>
          <a className="text-link" href="https://www.facebook.com/share/1AXd2NK8N1/?mibextid=wwXIfr" target="_blank" rel="noreferrer">
            {t('result.facebook')}
          </a>
        </div>
      </section>
    </main>
  )
}
