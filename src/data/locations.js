import locations from './locations.json'
import { loc, readLang } from '../lib/i18n.js'

function clean(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
}

export const wilayas = locations.wilayas.map((wilaya) => ({
  code: wilaya.code,
  name: clean(wilaya.fr),
  ar: clean(wilaya.ar),
  en: clean(wilaya.en),
  fr: clean(wilaya.fr),
}))

export const communes = locations.communes.map((commune) => ({
  wilayaCode: commune.w,
  name: clean(commune.fr),
  ar: clean(commune.ar),
  en: clean(commune.en),
  fr: clean(commune.fr),
}))

export function locationLabel(item, lang = readLang()) {
  if (!item) return ''
  return loc({ fr: item.fr || item.name, en: item.en, ar: item.ar }, lang) || item.name || ''
}

export function locationSearch(item) {
  return [item?.fr, item?.en, item?.ar, item?.name, item?.code].filter(Boolean).join(' ')
}

export function getWilaya(code) {
  return wilayas.find((wilaya) => wilaya.code === code)
}

function foldName(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function findWilaya(value) {
  if (!value) return null
  const needle = foldName(value)
  return (
    getWilaya(value) ||
    wilayas.find(
      (wilaya) =>
        wilaya.name === value ||
        wilaya.en === value ||
        wilaya.ar === value ||
        wilaya.fr === value ||
        foldName(wilaya.fr) === needle ||
        foldName(wilaya.en) === needle,
    )
  )
}

export function getCommunes(wilayaCode) {
  return communes.filter((commune) => commune.wilayaCode === wilayaCode)
}

export function getCommune(wilayaCode, name) {
  if (!name) return null
  return getCommunes(wilayaCode).find(
    (commune) => commune.name === name || commune.en === name || commune.ar === name || commune.fr === name,
  )
}

export function orderWilayaLabel(order, lang = readLang()) {
  const wilaya = findWilaya(order?.wilayaCode || order?.wilaya)
  return wilaya ? locationLabel(wilaya, lang) : order?.wilaya || ''
}

export function orderCommuneValue(order) {
  if (order?.commune) return order.commune
  return String(order?.address || '')
    .split(',')[0]
    .trim()
}

export function orderCommuneLabel(order, lang = readLang()) {
  const wilaya = findWilaya(order?.wilayaCode || order?.wilaya)
  const value = orderCommuneValue(order)
  const commune = wilaya ? getCommune(wilaya.code, value) : null
  return commune ? locationLabel(commune, lang) : value
}
