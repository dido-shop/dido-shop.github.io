import { i18nText, loc, readLang, toI18n } from '../lib/i18n.js'

const sizes = ['S', 'M', 'L', 'XL']

function color(id, name, hex, image, focus = 'center') {
  return { id, name, hex, image, focus }
}

export const defaultCategories = [
  {
    id: 'pullovers',
    name: { fr: 'Pullovers', en: 'Sweaters', ar: 'كنزات' },
    detail: { fr: 'Mailles & pulls oversize', en: 'Knits & oversized sweaters', ar: 'حياكة وكنزات واسعة' },
    image: './categories/library/sweaters.webp',
  },
  {
    id: 'hoodies',
    name: { fr: 'Hoodies', en: 'Hoodies', ar: 'هوديز' },
    detail: { fr: 'Sweats à capuche', en: 'Hooded sweatshirts', ar: 'كنزات بقلنسوة' },
    image: './categories/library/hoodies.webp',
  },
  {
    id: 'vestes',
    name: { fr: 'Vestes', en: 'Jackets', ar: 'سترات' },
    detail: { fr: 'Vestes & blousons', en: 'Jackets & outer layers', ar: 'سترات وجاكيتات' },
    image: './categories/library/jackets.webp',
  },
  {
    id: 'nouveautes',
    name: { fr: 'Nouveautés', en: 'New in', ar: 'جديد' },
    detail: { fr: 'Nos dernières pièces', en: 'Our latest pieces', ar: 'أحدث قطعنا' },
    image: './categories/library/nouveautes.webp',
  },
  {
    id: 'cardigans',
    name: { fr: 'Cardigans', en: 'Cardigans', ar: 'كارديغان' },
    detail: { fr: 'Mailles ouvertes', en: 'Open knits', ar: 'حياكة مفتوحة' },
    image: './categories/library/cardigans.webp',
  },
  {
    id: 'ensembles',
    name: { fr: 'Ensembles', en: 'Sets', ar: 'أطقم' },
    detail: { fr: 'Looks complets', en: 'Complete looks', ar: 'إطلالات كاملة' },
    image: './categories/library/modest.webp',
  },
]

export const defaultProducts = [
  {
    id: 'pull-oversize',
    name: { fr: 'Pull oversize bleu ciel', en: 'Sky-blue oversized sweater', ar: 'كنزة واسعة أزرق سماوي' },
    blurb: { fr: 'Maille douce, coupe ample', en: 'Soft knit, generous fit', ar: 'حياكة ناعمة، قصة واسعة' },
    description: {
      fr: 'Un pull oversize en maille douce, facile à porter au quotidien. La coupe ample garde la chaleur sans alourdir la silhouette.',
      en: 'An oversized sweater in a soft knit, easy to wear every day. The generous cut keeps the warmth without weighing the silhouette down.',
      ar: 'كنزة واسعة من حياكة ناعمة، سهلة للارتداء يومياً. القصة الواسعة تحافظ على الدفء دون إثقال القوام.',
    },
    price: 2900,
    badge: 'Best-seller',
    flags: ['Best-seller'],
    category: 'pullovers',
    isNew: false,
    available: true,
    packageCoeff: { num: 1, den: 3 },
    mainColorId: 'bleu',
    material: { fr: 'Maille douce', en: 'Soft knit', ar: 'حياكة ناعمة' },
    cut: { fr: 'Oversize', en: 'Oversized', ar: 'واسع' },
    care: { fr: 'Lavage à 30°', en: 'Wash at 30°', ar: 'غسل على 30°' },
    sizes,
    colors: [color('bleu', { fr: 'Bleu ciel', en: 'Sky blue', ar: 'أزرق سماوي' }, '#9eb7c9', './products/pull-oversize.webp', 'center 18%')],
  },
  {
    id: 'hoodie-noir',
    name: { fr: 'Hoodie oversize noir', en: 'Black oversized hoodie', ar: 'هودي واسع أسود' },
    blurb: { fr: 'Capuche large, molleton chaud', en: 'Wide hood, warm fleece', ar: 'قلنسوة واسعة، صوف دافئ' },
    description: {
      fr: 'Hoodie oversize en molleton, avec une capuche large et une coupe décontractée. Une pièce simple pour les journées fraîches.',
      en: 'An oversized fleece hoodie with a wide hood and a relaxed cut. A simple piece for cooler days.',
      ar: 'هودي واسع من الصوف، بقلنسوة واسعة وقصة مريحة. قطعة بسيطة للأيام الباردة.',
    },
    price: 3200,
    badge: 'Tendance',
    flags: ['Tendance'],
    category: 'hoodies',
    isNew: false,
    available: true,
    packageCoeff: { num: 1, den: 4 },
    mainColorId: 'noir',
    material: { fr: 'Molleton', en: 'Fleece', ar: 'صوف' },
    cut: { fr: 'Oversize', en: 'Oversized', ar: 'واسع' },
    care: { fr: 'Lavage à 30°', en: 'Wash at 30°', ar: 'غسل على 30°' },
    sizes,
    colors: [color('noir', { fr: 'Noir', en: 'Black', ar: 'أسود' }, '#1c1412', './products/hoodie-noir.webp', 'center 28%')],
  },
  {
    id: 'pull-imprime',
    name: { fr: 'Pull maille rouge', en: 'Red knit sweater', ar: 'كنزة حمراء محبوكة' },
    blurb: { fr: 'Maille torsadée, teinte vive', en: 'Cable knit, vivid shade', ar: 'حياكة مجدولة، لون حي' },
    description: {
      fr: 'Pull en maille torsadée, dans un rouge profond. Il apporte de la couleur à une tenue d’hiver tout en restant confortable.',
      en: 'A cable-knit sweater in a deep red. It brings colour to a winter outfit while staying comfortable.',
      ar: 'كنزة بحياكة مجدولة، بلون أحمر عميق. تضيف لوناً إلى إطلالة الشتاء مع بقائها مريحة.',
    },
    price: 2900,
    badge: 'Nouveauté',
    flags: ['Nouveauté'],
    category: 'pullovers',
    isNew: true,
    available: true,
    packageCoeff: { num: 1, den: 3 },
    mainColorId: 'rouge',
    material: { fr: 'Maille torsadée', en: 'Cable knit', ar: 'حياكة مجدولة' },
    cut: { fr: 'Regular', en: 'Regular', ar: 'عادي' },
    care: { fr: 'Lavage à 30°', en: 'Wash at 30°', ar: 'غسل على 30°' },
    sizes,
    colors: [color('rouge', { fr: 'Rouge', en: 'Red', ar: 'أحمر' }, '#b4232c', './products/pull-imprime.webp', 'center 30%')],
  },
  {
    id: 'veste-zippee',
    name: { fr: 'Veste doudoune beige', en: 'Beige puffer jacket', ar: 'سترة منفوخة بيج' },
    blurb: { fr: 'Chaleur légère pour l’hiver', en: 'Light warmth for winter', ar: 'دفء خفيف للشتاء' },
    description: {
      fr: 'Doudoune beige, légère et chaude, avec une fermeture zippée. Pensée pour les sorties d’hiver sans perdre en allure.',
      en: 'A beige puffer, light and warm, with a zip closure. Made for winter outings without losing polish.',
      ar: 'سترة منفوخة بيج، خفيفة ودافئة، بسحّاب. مصممة لخروج الشتاء دون فقدان الأناقة.',
    },
    price: 3500,
    badge: 'Coup de cœur',
    flags: ['Coup de cœur', 'Nouveauté'],
    category: 'vestes',
    isNew: true,
    available: true,
    packageCoeff: { num: 1, den: 2 },
    mainColorId: 'beige',
    material: { fr: 'Doudoune légère', en: 'Light puffer', ar: 'سترة منفوخة خفيفة' },
    cut: { fr: 'Regular', en: 'Regular', ar: 'عادي' },
    care: { fr: 'Nettoyage délicat', en: 'Gentle clean', ar: 'تنظيف لطيف' },
    sizes,
    colors: [color('beige', { fr: 'Beige', en: 'Beige', ar: 'بيج' }, '#d8c3a5', './products/veste-zippee.webp', 'center 35%')],
  },
  {
    id: 'hoodie-creme',
    name: { fr: 'Hoodie beige', en: 'Beige hoodie', ar: 'هودي بيج' },
    blurb: { fr: 'Capuche douce, coupe décontractée', en: 'Soft hood, relaxed fit', ar: 'قلنسوة ناعمة، قصة مريحة' },
    description: {
      fr: 'Hoodie beige à capuche, doux et facile à assortir. Une base neutre pour un look confortable et soigné.',
      en: 'A beige hooded sweatshirt, soft and easy to match. A neutral base for a comfortable, polished look.',
      ar: 'هودي بيج بقلنسوة، ناعم وسهل التنسيق. قاعدة محايدة لإطلالة مريحة وأنيقة.',
    },
    price: 3400,
    badge: 'Nouveauté',
    flags: ['Nouveauté'],
    category: 'hoodies',
    isNew: true,
    available: true,
    packageCoeff: { num: 1, den: 4 },
    mainColorId: 'beige',
    material: { fr: 'Molleton doux', en: 'Soft fleece', ar: 'صوف ناعم' },
    cut: { fr: 'Regular', en: 'Regular', ar: 'عادي' },
    care: { fr: 'Lavage à 30°', en: 'Wash at 30°', ar: 'غسل على 30°' },
    sizes,
    colors: [color('beige', { fr: 'Beige', en: 'Beige', ar: 'بيج' }, '#d9c4b0', './products/hoodie-creme.webp', 'center 32%')],
  },
  {
    id: 'pull-rose',
    name: { fr: 'Pull maille rose', en: 'Pink knit sweater', ar: 'كنزة وردية محبوكة' },
    blurb: { fr: 'Maille torsadée, teinte poudrée', en: 'Cable knit, powder shade', ar: 'حياكة مجدولة، لون بودري' },
    description: {
      fr: 'Pull en maille torsadée. Une pièce douce, chaude, et facile à porter avec un jean ou une jupe.',
      en: 'A cable-knit sweater. Soft, warm, and easy to wear with jeans or a skirt.',
      ar: 'كنزة بحياكة مجدولة. قطعة ناعمة ودافئة، سهلة الارتداء مع جينز أو تنورة.',
    },
    price: 2700,
    flags: [],
    category: 'pullovers',
    isNew: false,
    available: true,
    packageCoeff: { num: 1, den: 3 },
    mainColorId: 'rose',
    material: { fr: 'Maille torsadée', en: 'Cable knit', ar: 'حياكة مجدولة' },
    cut: { fr: 'Regular', en: 'Regular', ar: 'عادي' },
    care: { fr: 'Lavage à 30°', en: 'Wash at 30°', ar: 'غسل على 30°' },
    sizes,
    colors: [
      color('rose', { fr: 'Rose', en: 'Pink', ar: 'وردي' }, '#e3a0ae', './products/pull-rose.webp', 'center 22%'),
      color('creme', { fr: 'Crème', en: 'Cream', ar: 'كريمي' }, '#e7d3c4', './products/pull-creme.webp', 'center 28%'),
    ],
  },
  {
    id: 'pull-creme',
    name: { fr: 'Pull maille crème', en: 'Cream knit sweater', ar: 'كنزة كريمية محبوكة' },
    blurb: { fr: 'Basique chaud pour tous les jours', en: 'A warm everyday basic', ar: 'أساسي دافئ لكل يوم' },
    description: {
      fr: 'Pull crème en maille, coupe confortable et teinte claire. Un basique d’hiver à garder toute la saison.',
      en: 'A cream knit sweater with a comfortable cut and a light shade. A winter basic to keep all season.',
      ar: 'كنزة كريمية محبوكة، قصة مريحة ولون فاتح. أساسي شتوي يبقى طوال الموسم.',
    },
    price: 2600,
    flags: [],
    category: 'cardigans',
    isNew: false,
    available: true,
    packageCoeff: { num: 1, den: 3 },
    mainColorId: 'creme',
    material: { fr: 'Maille', en: 'Knit', ar: 'حياكة' },
    cut: { fr: 'Regular', en: 'Regular', ar: 'عادي' },
    care: { fr: 'Lavage à 30°', en: 'Wash at 30°', ar: 'غسل على 30°' },
    sizes,
    colors: [color('creme', { fr: 'Crème', en: 'Cream', ar: 'كريمي' }, '#e7d3c4', './products/pull-creme.webp', 'center 28%')],
  },
  {
    id: 'pull-anthracite',
    name: { fr: 'Pull maille anthracite', en: 'Charcoal knit sweater', ar: 'كنزة رمادية فحمية' },
    blurb: { fr: 'Ton profond, facile à assortir', en: 'Deep tone, easy to match', ar: 'لون عميق، سهل التنسيق' },
    description: {
      fr: 'Pull anthracite en maille épaisse. Un ton profond, simple à associer, pour un hiver plus habillé.',
      en: 'A charcoal sweater in a thick knit. A deep tone, simple to pair, for a more dressed winter.',
      ar: 'كنزة فحمية بحياكة سميكة. لون عميق وسهل التنسيق لشتاء أكثر أناقة.',
    },
    price: 2700,
    flags: [],
    category: 'pullovers',
    isNew: false,
    available: false,
    packageCoeff: { num: 1, den: 3 },
    mainColorId: 'anthracite',
    material: { fr: 'Maille épaisse', en: 'Thick knit', ar: 'حياكة سميكة' },
    cut: { fr: 'Regular', en: 'Regular', ar: 'عادي' },
    care: { fr: 'Lavage à 30°', en: 'Wash at 30°', ar: 'غسل على 30°' },
    sizes,
    colors: [color('anthracite', { fr: 'Anthracite', en: 'Charcoal', ar: 'رمادي فحمي' }, '#4d4a4a', './products/pull-anthracite.webp', '28% center')],
  },
]

export const shopContact = {
  facebook: 'https://www.facebook.com/share/1AXd2NK8N1/?mibextid=wwXIfr',
}

export function smallImageSrc(url) {
  const value = String(url || '')
  if (!value) return ''
  if (value.includes('/categories/library/s/') || value.includes('/products/s/')) return value.split('?')[0]
  if (value.includes('/categories/library/')) return value.split('?')[0].replace('/categories/library/', '/categories/library/s/')
  if (value.includes('/products/') && !value.includes('ik.imagekit.io')) {
    return value.split('?')[0].replace('/products/', '/products/s/')
  }
  if (value.includes('ik.imagekit.io')) {
    const bare = value.split('?')[0]
    if (/-s[_-]/.test(bare) || bare.includes('-s.')) return bare
    return `${bare}?tr=w-480,q-78`
  }
  return value
}

export function shopImageSrc(url, width) {
  const value = String(url || '')
  const list = Number(width) > 0 && Number(width) <= 640
  const source = list ? smallImageSrc(value) : value
  if (!source.includes('ik.imagekit.io') || !width) return source
  if (source.includes('tr=')) return source
  const bare = source.split('?')[0]
  if (list) return bare
  return `${bare}?tr=w-${width}`
}

export const defaultSettings = {
  homePrice: 800,
  deskPrice: 600,
  hours: { fr: 'Tous les jours, 9h — 20h', en: 'Every day, 9am — 8pm', ar: 'كل يوم، 9 ص — 8 م' },
  heroKicker: { fr: 'Nouvelle saison', en: 'New season', ar: 'موسم جديد' },
  heroTitle: { fr: 'Collection', en: 'Collection', ar: 'مجموعة' },
  heroSeason: { fr: 'Hiver', en: 'Winter', ar: 'الشتاء' },
  heroText: {
    fr: 'Des pièces chaudes, tendance et confortables pour un style féminin et moderne.',
    en: 'Warm, on-trend and comfortable pieces for a feminine, modern style.',
    ar: 'قطع دافئة ورائجة ومريحة لأسلوب أنثوي وعصري.',
  },
  shopOpen: true,
}

export const FLAG_OPTIONS = [
  'Nouveauté',
  'Best-seller',
  'Tendance',
  'Coup de cœur',
  'Édition limitée',
  'Promotion',
  'Exclusivité',
]

export const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Unique']

export const COEFF_OPTIONS = [
  { num: 1, den: 1, label: '1/1' },
  { num: 1, den: 2, label: '1/2' },
  { num: 1, den: 3, label: '1/3' },
  { num: 1, den: 4, label: '1/4' },
  { num: 1, den: 5, label: '1/5' },
]

export const PACKAGE_OPTIONS = [
  { num: 1, den: 1 },
  { num: 1, den: 2 },
  { num: 1, den: 3 },
  { num: 1, den: 4 },
  { num: 1, den: 5 },
]

export const COLOR_PRESETS = [
  { name: { fr: 'Noir', en: 'Black', ar: 'أسود' }, hex: '#1c1412' },
  { name: { fr: 'Blanc', en: 'White', ar: 'أبيض' }, hex: '#f7f1ee' },
  { name: { fr: 'Beige', en: 'Beige', ar: 'بيج' }, hex: '#d8c3a5' },
  { name: { fr: 'Camel', en: 'Camel', ar: 'جملي' }, hex: '#b08968' },
  { name: { fr: 'Rose', en: 'Pink', ar: 'وردي' }, hex: '#e3a0ae' },
  { name: { fr: 'Fuchsia', en: 'Fuchsia', ar: 'فوشيا' }, hex: '#c44d78' },
  { name: { fr: 'Rouge', en: 'Red', ar: 'أحمر' }, hex: '#b4232c' },
  { name: { fr: 'Bordeaux', en: 'Burgundy', ar: 'عنابي' }, hex: '#6e2430' },
  { name: { fr: 'Bleu', en: 'Blue', ar: 'أزرق' }, hex: '#9eb7c9' },
  { name: { fr: 'Marine', en: 'Navy', ar: 'كحلي' }, hex: '#24364d' },
  { name: { fr: 'Crème', en: 'Cream', ar: 'كريمي' }, hex: '#e7d3c4' },
  { name: { fr: 'Ivoire', en: 'Ivory', ar: 'عاجي' }, hex: '#efe6d6' },
  { name: { fr: 'Anthracite', en: 'Charcoal', ar: 'رمادي فحمي' }, hex: '#4d4a4a' },
  { name: { fr: 'Kaki', en: 'Khaki', ar: 'كاكي' }, hex: '#6d7454' },
  { name: { fr: 'Vert sauge', en: 'Sage green', ar: 'أخضر مريمية' }, hex: '#8aa087' },
  { name: { fr: 'Lilas', en: 'Lilac', ar: 'ليلكي' }, hex: '#b7a6c9' },
]

export function sameI18n(left, right) {
  if (left == null || right == null) return false
  if (left === right) return true
  const a = toI18n(left)
  const b = toI18n(right)
  return Boolean(
    (a.fr && a.fr === b.fr) ||
      (a.en && a.en === b.en) ||
      (a.ar && a.ar === b.ar) ||
      (typeof left === 'string' && (left === b.fr || left === b.en || left === b.ar)) ||
      (typeof right === 'string' && (right === a.fr || right === a.en || right === a.ar)),
  )
}

export function formatPrice(value, lang = readLang()) {
  const locale = lang === 'ar' ? 'ar-DZ' : lang === 'en' ? 'en-DZ' : 'fr-DZ'
  const amount = Number(value || 0).toLocaleString(locale)
  const unit = lang === 'ar' ? 'دج' : 'DZD'
  return `${amount} ${unit}`
}

export function formatDate(date = new Date(), lang = readLang()) {
  const locale = lang === 'ar' ? 'ar-DZ' : lang === 'en' ? 'en-GB' : 'fr-FR'
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function dateIsoFrom(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const FR_MONTHS = {
  janv: 0,
  janvier: 0,
  fevr: 1,
  févr: 1,
  fevrier: 1,
  février: 1,
  mars: 2,
  avr: 3,
  avril: 3,
  mai: 4,
  juin: 5,
  juil: 6,
  juillet: 6,
  aout: 7,
  août: 7,
  sept: 8,
  septembre: 8,
  oct: 9,
  octobre: 9,
  nov: 10,
  novembre: 10,
  dec: 11,
  déc: 11,
  decembre: 11,
  décembre: 11,
}

export function parseOrderDate(value) {
  if (!value) return null
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value
  const raw = String(value).trim()
  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
  const match = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .match(/^(\d{1,2})\s+([a-z.]+)\s+(\d{4})$/)
  if (!match) return null
  const month = FR_MONTHS[match[2].replace(/\.$/, '')]
  if (month == null) return null
  return new Date(Number(match[3]), month, Number(match[1]))
}

export function orderDateLabel(order, lang = readLang()) {
  const parsed = parseOrderDate(order?.dateIso) || parseOrderDate(order?.date)
  return parsed ? formatDate(parsed, lang) : order?.date || ''
}

export function normalizeCoeff(coeff) {
  if (coeff && Number(coeff.num) > 0 && Number(coeff.den) > 0) {
    return { num: Number(coeff.num), den: Number(coeff.den) }
  }
  if (typeof coeff === 'string' && coeff.includes('/')) {
    const [num, den] = coeff.split('/').map(Number)
    if (num > 0 && den > 0) return { num, den }
  }
  return { num: 1, den: 1 }
}

export function formatCoeff(coeff) {
  const value = normalizeCoeff(coeff)
  return `${value.num}/${value.den}`
}

export function piecesPerPackage(coeff) {
  const value = normalizeCoeff(coeff)
  return Math.max(1, Math.round(value.den / value.num))
}

export function formatPackageFit(coeff, t) {
  const pieces = piecesPerPackage(coeff)
  if (!t) return pieces === 1 ? '1 pièce par colis' : `${pieces} pièces par colis`
  return pieces === 1 ? t('pack.fit.one') : t('pack.fit.many', { count: pieces })
}

export function productFlags(product) {
  if (Array.isArray(product?.flags)) return product.flags.filter(Boolean)
  const flags = []
  if (product?.isNew || product?.badge === 'Nouveauté') flags.push('Nouveauté')
  if (product?.badge && product.badge !== 'Nouveauté') flags.push(product.badge)
  return flags
}

export function foldText(value) {
  return String(i18nText(value) || value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function defaultSize(product) {
  if (product?.sizes?.includes('M')) return 'M'
  return product?.sizes?.[0] || 'M'
}

export function cartLoad(lines) {
  return lines.reduce((sum, line) => {
    const coeff = normalizeCoeff(line.product?.packageCoeff || line.packageCoeff)
    return sum + Number(line.qty || 0) * (coeff.num / coeff.den)
  }, 0)
}

export function packageCount(lines) {
  if (!lines.length) return 0
  const load = Math.round(cartLoad(lines) * 1000) / 1000
  return Math.max(1, Math.ceil(load))
}

export function formatPackages(count, t) {
  if (!t) return `${count} colis`
  return count === 1 ? t('packages.one') : t('packages.many', { count })
}

export function getProduct(products, id) {
  return products.find((product) => product.id === id)
}

export function slugify(value) {
  const text = loc(value, 'fr') || String(value || '')
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `item-${Date.now()}`
  )
}

export function productCover(product, colorId) {
  const chosen =
    product.colors?.find((item) => item.id === colorId) ||
    product.colors?.find((item) => item.id === product.mainColorId) ||
    product.colors?.[0]
  return {
    image: chosen?.image || product.image || './products/pull-rose.webp',
    focus: chosen?.focus || product.focus || 'center',
    color: chosen,
  }
}

export function filterProducts(products, categoryId) {
  const visible = products.filter((product) => product.available !== false)
  if (!categoryId || categoryId === 'tous') return visible
  if (categoryId === 'nouveautes') {
    return visible.filter((product) => productFlags(product).includes('Nouveauté') || product.isNew)
  }
  return visible.filter((product) => product.category === categoryId)
}

export function shopCategories(categories, products) {
  return categories.filter((category) => filterProducts(products, category.id).length > 0)
}

export function productCategories(categories) {
  return categories.filter((category) => category.id !== 'nouveautes')
}

export function normalizeDzPhone(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.startsWith('213') && digits.length === 12) return `0${digits.slice(3)}`
  if (digits.startsWith('00213') && digits.length === 14) return `0${digits.slice(5)}`
  return digits
}

export function isDzPhone(value) {
  return /^0[567]\d{8}$/.test(normalizeDzPhone(value))
}

export function nextOrderId(orders) {
  const highest = orders.reduce((max, order) => {
    const value = Number(String(order?.id || '').replace(/^DS-/i, ''))
    return Number.isFinite(value) ? Math.max(max, value) : max
  }, 1100)
  return `DS-${highest + 1}`
}

export function findOrderProduct(products, item) {
  return (
    products.find((product) => product.id === item.productId) ||
    products.find((product) => sameI18n(product.name, item.name))
  )
}

export function findOrderColor(product, item) {
  if (!product) return null
  return (
    product.colors?.find((color) => color.id === item.colorId) ||
    product.colors?.find((color) => sameI18n(color.name, item.color)) ||
    product.colors?.[0] ||
    null
  )
}

export function deliveryKey(value) {
  if (value === 'Au bureau' || value === 'desk') return 'desk'
  return 'home'
}

export function isDeskDelivery(value) {
  return deliveryKey(value) === 'desk'
}
