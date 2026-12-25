import { useEffect, useRef, useState } from 'react'
import { deliveryKey, formatPrice } from '../data/catalog.js'
import { orderCommuneLabel, orderWilayaLabel } from '../data/locations.js'
import { callApi } from '../lib/api.js'
import { useLang } from '../lib/i18n.js'
import { isolateLtr } from '../components/PhoneText.jsx'

export default function OrderResult({ order }) {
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

  const view = current || order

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
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="page result-page">
      <section className="result-hero">
        <div className="wrap result-hero-inner">
          <p className="eyebrow">{t('result.received')}</p>
          <h1>{t('result.thanks', { name: view.customer })}</h1>
          <p>{t('result.noted', { id: view.id, phone: isolateLtr(view.phone) })}</p>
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
              <div className="summary-row" key={`${loc(item.name)}-${item.size}-${loc(item.color)}`}>
                <span>
                  {loc(item.name)}
                  {loc(item.color) ? ` · ${loc(item.color)}` : ''} · {item.size} × {item.qty}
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
              <strong>{formatPrice(view.deliveryPrice, lang)}</strong>
            </div>
            <div className="summary-row total">
              <span>{t('result.total')}</span>
              <strong>{formatPrice(view.total, lang)}</strong>
            </div>
          </div>

          <a className="btn btn-dark" href="#/boutique">
            {t('result.continue')}
          </a>
        </div>
      </section>
    </main>
  )
}
