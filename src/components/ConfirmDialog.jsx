import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useLang } from '../lib/i18n.js'

export default function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}) {
  const { t } = useLang()

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  return createPortal(
    <div className="confirm-root">
      <button className="confirm-overlay" type="button" aria-label={t('confirm.close')} onClick={onCancel} />
      <div className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">{title}</h2>
        <p>{text}</p>
        <div className="confirm-actions">
          <button className="btn btn-danger" type="button" onClick={onConfirm}>
            {confirmLabel || t('confirm.confirm')}
          </button>
          <button className="btn btn-soft" type="button" onClick={onCancel}>
            {cancelLabel || t('confirm.cancel')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
