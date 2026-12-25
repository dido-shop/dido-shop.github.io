import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { categoryImages } from '../data/categoryImages.js'
import { shopImageSrc } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'

export default function CategoryImagePicker({ open, value, onSelect, onClose }) {
  const { t, loc } = useLang()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) return undefined
    setQuery('')
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return categoryImages
    return categoryImages.filter((item) =>
      [item.id, item.label.fr, item.label.en, item.label.ar, ...(item.tags || [])].some((text) =>
        text.toLowerCase().includes(needle),
      ),
    )
  }, [query])

  if (!open) return null

  return createPortal(
    <div className="confirm-root category-picker-root">
      <button className="confirm-overlay" type="button" aria-label={t('confirm.close')} onClick={onClose} />
      <div className="category-picker-card" role="dialog" aria-modal="true" aria-labelledby="category-picker-title">
        <div className="category-picker-head">
          <div>
            <h2 id="category-picker-title">{t('admin.chooseCategoryImage')}</h2>
            <p>{t('admin.categoryImageHint')}</p>
          </div>
          <button className="btn btn-soft" type="button" onClick={onClose}>
            {t('confirm.close')}
          </button>
        </div>
        <label className="category-picker-search">
          <span>{t('admin.categoryImageSearch')}</span>
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('admin.categoryImageSearchHint')}
          />
        </label>
        {visible.length ? (
          <div className="category-image-grid" role="listbox" aria-label={t('admin.categoryImage')}>
            {visible.map((item) => (
              <button
                key={item.id}
                className={`category-image-choice${value === item.src ? ' is-active' : ''}`}
                type="button"
                role="option"
                aria-selected={value === item.src}
                onClick={() => onSelect(item.src)}
              >
                <img src={shopImageSrc(item.src, 240)} alt="" />
                <span>{loc(item.label)}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted-note">{t('admin.categoryImageEmpty')}</p>
        )}
      </div>
    </div>,
    document.body,
  )
}
