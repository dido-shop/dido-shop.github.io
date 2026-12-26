export default function OrderGuardFields({ website, onWebsite }) {
  return (
    <label className="order-guard" aria-hidden="true">
      Site
      <input
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(event) => onWebsite(event.target.value)}
      />
    </label>
  )
}
