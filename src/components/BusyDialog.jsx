import { createPortal } from 'react-dom'

export default function BusyDialog({ open, label }) {
  if (!open) return null

  return createPortal(
    <div className="busy-root" role="alertdialog" aria-modal="true" aria-live="assertive" aria-label={label}>
      <div className="busy-card">
        <span className="busy-spinner" aria-hidden="true" />
        <p>{label}</p>
      </div>
    </div>,
    document.body,
  )
}
