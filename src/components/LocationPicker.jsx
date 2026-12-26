import { useEffect, useMemo, useRef, useState } from 'react'

function fold(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export default function LocationPicker({
  label,
  value,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled = false,
  disabledPlaceholder,
  onChange,
}) {
  const rootRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = options.find((option) => option.id === value)

  const results = useMemo(() => {
    const needle = fold(query.trim())
    if (!needle) return options
    return options.filter(
      (option) =>
        fold(option.label).includes(needle) ||
        fold(option.hint).includes(needle) ||
        fold(option.search).includes(needle) ||
        fold(option.note).includes(needle),
    )
  }, [options, query])

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (disabled) {
      setOpen(false)
      setQuery('')
    }
  }, [disabled])

  return (
    <div className={`choice-picker${open ? ' is-open' : ''}${disabled ? ' is-disabled' : ''}`} ref={rootRef}>
      <span className="field-label">{label}</span>
      <button
        className="choice-trigger"
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span>
          {selected
            ? `${selected.hint ? `${selected.hint} — ${selected.label}` : selected.label}${selected.note ? ` · ${selected.note}` : ''}`
            : disabled
              ? disabledPlaceholder || placeholder
              : placeholder}
        </span>
        <em aria-hidden="true">▾</em>
      </button>
      {open && (
        <div className="choice-panel" role="listbox" aria-label={label}>
          <input
            className="choice-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            autoFocus
          />
          <div className="choice-list">
            {results.map((option) => (
              <button
                key={option.id}
                className={`choice-option${option.hint ? '' : ' is-plain'}${value === option.id ? ' is-active' : ''}${option.unavailable ? ' is-unavailable' : ''}`}
                type="button"
                role="option"
                aria-selected={value === option.id}
                onClick={() => {
                  onChange(option.id)
                  setOpen(false)
                  setQuery('')
                }}
              >
                {option.hint && <strong>{option.hint}</strong>}
                <span>
                  {option.label}
                  {option.note ? <em className="choice-note">{option.note}</em> : null}
                </span>
              </button>
            ))}
            {results.length === 0 && <p className="choice-empty">{emptyText}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
