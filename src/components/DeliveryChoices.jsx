import { formatPrice } from '../data/catalog.js'
import { deliveryUnitPrice, wilayaDelivery } from '../data/delivery.js'
import { useLang } from '../lib/i18n.js'

export default function DeliveryChoices({ wilayaCode, value, packages, disabled = false, onChange }) {
  const { t, lang } = useLang()
  const prices = wilayaDelivery(wilayaCode)
  const selectedUnit = deliveryUnitPrice(wilayaCode, value)
  const wilayaMissing = Boolean(wilayaCode) && !prices.listed
  const modeMissing = Boolean(wilayaCode) && prices.listed && selectedUnit == null

  function cardCopy(mode) {
    if (!wilayaCode) return t('checkout.needWilayaPrice')
    const unit = mode === 'desk' ? prices.desk : prices.home
    if (unit == null) return t('checkout.modeUnavailableShort')
    return t('checkout.perPackage', {
      price: formatPrice(unit, lang),
      total: formatPrice(packages * unit, lang),
    })
  }

  return (
    <div className="choice-block">
      <span className="field-label">{t('checkout.mode')}</span>
      <div className="delivery-grid">
        {['home', 'desk'].map((mode) => {
          const unavailable = Boolean(wilayaCode) && deliveryUnitPrice(wilayaCode, mode) == null
          return (
            <button
              key={mode}
              className={`delivery-card${value === mode ? ' is-active' : ''}${unavailable ? ' is-unavailable' : ''}`}
              type="button"
              disabled={disabled}
              onClick={() => onChange(mode)}
            >
              <strong>{t(mode === 'desk' ? 'checkout.desk' : 'checkout.home')}</strong>
              <small>{cardCopy(mode)}</small>
            </button>
          )
        })}
      </div>
      {wilayaMissing && <p className="delivery-note">{t('checkout.wilayaUnavailable')}</p>}
      {modeMissing && <p className="delivery-note">{t('checkout.modeUnavailable')}</p>}
    </div>
  )
}
