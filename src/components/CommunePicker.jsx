import { getCommunes, locationLabel, locationSearch } from '../data/locations.js'
import { useLang } from '../lib/i18n.js'
import LocationPicker from './LocationPicker.jsx'

export default function CommunePicker({ wilayaCode, value, onChange }) {
  const { lang, t } = useLang()
  const options = getCommunes(wilayaCode).map((commune) => ({
    id: commune.name,
    label: locationLabel(commune, lang),
    search: locationSearch(commune),
  }))

  return (
    <LocationPicker
      label={t('checkout.commune')}
      value={value}
      options={options}
      placeholder={t('checkout.pickCommune')}
      disabledPlaceholder={t('checkout.needWilaya')}
      searchPlaceholder={t('checkout.searchCommune')}
      emptyText={t('checkout.noCommune')}
      disabled={!wilayaCode}
      onChange={onChange}
    />
  )
}
