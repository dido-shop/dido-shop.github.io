import { useState } from 'react'
import { isDzPhone, normalizeDzPhone } from '../data/catalog.js'
import { callApi } from '../lib/api.js'
import { useLang } from '../lib/i18n.js'
import OrderResult from './OrderResult.jsx'

export default function OrderLookup() {
  const { t } = useLang()
  const [id, setId] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [order, setOrder] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    const orderId = id.trim().toUpperCase()
    if (!orderId || !isDzPhone(phone)) {
      setError(t('lookup.errDetails'))
      return
    }
    setLoading(true)
    setError('')
    const result = await callApi('shop.order.receipt', { id: orderId, phone: normalizeDzPhone(phone) })
    setLoading(false)
    if (!result.ok || !result.payload?.order) {
      setOrder(null)
      setError(t('lookup.missing'))
      return
    }
    setOrder(result.payload.order)
  }

  if (order) return <OrderResult order={order} lookup />

  return (
    <main className="page">
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">{t('lookup.eyebrow')}</p>
          <h1>{t('lookup.title')}</h1>
          <p>{t('lookup.intro')}</p>
        </div>
      </section>
      <section className="section">
        <form className="wrap checkout-form lookup-form" onSubmit={handleSubmit}>
          <label>
            {t('lookup.id')}
            <input value={id} onChange={(event) => setId(event.target.value)} autoComplete="off" placeholder="DS-0000" />
          </label>
          <label>
            {t('checkout.phone')}
            <input
              className="phone-ltr"
              dir="ltr"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              placeholder="05 XX XX XX XX"
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn btn-dark" type="submit" disabled={loading}>
            {loading ? t('lookup.loading') : t('lookup.submit')}
          </button>
        </form>
      </section>
    </main>
  )
}
