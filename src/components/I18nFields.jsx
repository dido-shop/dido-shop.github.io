import { LANGS, asI18n, useLang } from '../lib/i18n.js'

export default function I18nFields({
  label,
  hint,
  optional = false,
  placeholder,
  value,
  onChange,
  multiline = false,
  rows = 3,
}) {
  const { t } = useLang()
  const current = asI18n(value)
  const Field = multiline ? 'textarea' : 'input'

  return (
    <div className="i18n-fields">
      <div className="field-head">
        <span className="field-label">{label}</span>
        <span className={`field-tag${optional ? ' is-optional' : ''}`}>
          {optional ? t('admin.optional') : t('admin.required')}
        </span>
      </div>
      {hint && <p className="field-hint">{hint}</p>}
      <div className="i18n-fields-grid">
        {LANGS.map((code) => (
          <label key={code}>
            {t(`lang.${code}`)}
            <Field
              rows={multiline ? rows : undefined}
              dir={code === 'ar' ? 'rtl' : 'ltr'}
              placeholder={placeholder}
              value={current[code]}
              onChange={(event) => onChange({ ...current, [code]: event.target.value })}
            />
          </label>
        ))}
      </div>
    </div>
  )
}
