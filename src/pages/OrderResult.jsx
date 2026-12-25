import { deliveryKey, formatPrice } from '../data/catalog.js'
import { orderCommuneLabel, orderWilayaLabel } from '../data/locations.js'
import { useLang } from '../lib/i18n.js'
import { isolateLtr } from '../components/PhoneText.jsx'

export default function OrderResult({ order }) {
  const { t, loc, lang } = useLang()

  if (!order) {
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
          <h1>{t('result.thanks', { name: order.customer })}</h1>
          <p>{t('result.noted', { id: order.id, phone: isolateLtr(order.phone) })}</p>
        </div>
      </section>

      <section className="result-body">
        <div className="wrap result-stack">
          <div className="result-grid">
            <div>
              <span>{t('result.wilaya')}</span>
              <strong>{orderWilayaLabel(order, lang)}</strong>
            </div>
            <div>
              <span>{t('result.delivery')}</span>
              <strong>{t(`delivery.${deliveryKey(order.delivery)}`)}</strong>
            </div>
            <div>
              <span>{t('result.commune')}</span>
              <strong>{orderCommuneLabel(order, lang)}</strong>
            </div>
            <div>
              <span>{t('result.payment')}</span>
              <strong>{t('result.cod')}</strong>
            </div>
          </div>

          <div className="result-summary">
            {order.items.map((item) => (
              <div className="summary-row" key={`${loc(item.name)}-${item.size}-${loc(item.color)}`}>
                <span>
                  {loc(item.name)}
                  {loc(item.color) ? ` · ${loc(item.color)}` : ''} · {item.size} × {item.qty}
                </span>
                <strong>{formatPrice(item.price * item.qty, lang)}</strong>
              </div>
            ))}
            {order.packages ? (
              <div className="summary-row">
                <span>{t('result.packages')}</span>
                <strong>{order.packages}</strong>
              </div>
            ) : null}
            <div className="summary-row">
              <span>{t('result.delivery')}</span>
              <strong>{formatPrice(order.deliveryPrice, lang)}</strong>
            </div>
            <div className="summary-row total">
              <span>{t('result.total')}</span>
              <strong>{formatPrice(order.total, lang)}</strong>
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
