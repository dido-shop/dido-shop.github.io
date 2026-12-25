import { useRef } from 'react'
import { useLang } from '../lib/i18n.js'

export default function ImageUpload({
  image,
  status = 'idle',
  progress = 0,
  error = '',
  label,
  onSelect,
}) {
  const { t } = useLang()
  const inputRef = useRef(null)
  const busy = status === 'uploading'
  const done = (status === 'done' || status === 'ready') && Boolean(image)

  function takeFile(file) {
    if (file) onSelect(file)
  }

  return (
    <div className={`image-upload${done ? ' is-done' : ''}${busy ? ' is-busy' : ''}`}>
      <input
        ref={inputRef}
        className="sr-only-file"
        type="file"
        accept="image/*"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          takeFile(file)
        }}
      />

      {done ? (
        <div className="image-upload-preview">
          <img src={image} alt="" />
          <div>
            <strong>{t('upload.ready')}</strong>
            <span>{t('upload.readyNote')}</span>
            <button className="btn btn-soft" type="button" onClick={() => inputRef.current?.click()}>
              {t('upload.replace')}
            </button>
          </div>
        </div>
      ) : (
        <button
          className="image-drop"
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            takeFile(event.dataTransfer.files?.[0])
          }}
        >
          <strong>{busy ? t('upload.busy') : label || t('upload.add')}</strong>
          <span>{busy ? `${progress}%` : t('upload.hint')}</span>
          {busy && (
            <i className="image-upload-bar" aria-hidden="true">
              <b style={{ width: `${progress}%` }} />
            </i>
          )}
        </button>
      )}

      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
