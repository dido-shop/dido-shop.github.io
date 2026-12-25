export function isPhoneValue(value) {
  return /\d/.test(String(value || ''))
}

export function isolateLtr(value) {
  const text = String(value ?? '')
  if (!text) return text
  return `\u2066${text}\u2069`
}

export default function PhoneText({ value, className = '', as: Tag = 'span', ...props }) {
  const text = String(value ?? '')
  const phone = isPhoneValue(text)
  return (
    <Tag
      {...props}
      className={`${phone ? 'phone-ltr' : ''}${className ? ` ${className}` : ''}`.trim() || undefined}
      dir={phone ? 'ltr' : undefined}
    >
      {text}
    </Tag>
  )
}
