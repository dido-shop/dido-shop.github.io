import { locationLabel, locationSearch, wilayas } from '../data/locations.js'
import { useLang } from '../lib/i18n.js'
import LocationPicker from './LocationPicker.jsx'

export default function WilayaPicker({ value, onChange }) {
  const { lang, t } = useLang()
  return (
    <LocationPicker
      label={t('checkout.wilaya')}
      value={value}
      options={wilayas.map((wilaya) => ({
        id: wilaya.code,
        hint: wilaya.code,
        label: locationLabel(wilaya, lang),
        search: locationSearch(wilaya),
      }))}
      placeholder={t('checkout.pickWilaya')}
      searchPlaceholder={t('checkout.searchWilaya')}
      emptyText={t('checkout.noWilaya')}
      onChange={onChange}
    />
  )
}
