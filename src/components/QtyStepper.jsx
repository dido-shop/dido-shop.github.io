import { useRef } from 'react'
import gsap from 'gsap'
import { useLang } from '../lib/i18n.js'

export default function QtyStepper({ value, onChange, min = 0, max = 10, label, disabled = false }) {
  const { t } = useLang()
  const valueRef = useRef(null)
  const aria = label || t('qty.label')

  function setValue(next) {
    if (disabled) return
    const safe = Math.min(max, Math.max(min, next))
    onChange(safe)
    if (!valueRef.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(valueRef.current, { scale: 1.28, y: -2 }, { scale: 1, y: 0, duration: 0.22, ease: 'back.out(2)' })
  }

  return (
    <div className="qty-stepper" aria-label={aria}>
      <button type="button" aria-label={t('qty.dec')} disabled={disabled || value <= min} onClick={() => setValue(value - 1)}>
        −
      </button>
      <strong ref={valueRef}>{value}</strong>
      <button type="button" aria-label={t('qty.inc')} disabled={disabled || value >= max} onClick={() => setValue(value + 1)}>
        +
      </button>
    </div>
  )
}
