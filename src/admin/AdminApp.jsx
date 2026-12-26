import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  COLOR_PRESETS,
  defaultSize,
  deliveryKey,
  FLAG_OPTIONS,
  findOrderColor,
  findOrderProduct,
  foldText,
  formatPackageFit,
  formatPackages,
  formatPrice,
  orderDateLabel,
  normalizeCoeff,
  packageCount,
  PACKAGE_OPTIONS,
  parseOrderDate,
  piecesPerPackage,
  productCategories,
  productCover,
  productFlags,
  sameI18n,
  SIZE_OPTIONS,
  shopImageSrc,
  slugify,
} from '../data/catalog.js'
import { findWilaya, locationLabel, locationSearch, orderCommuneLabel, orderWilayaLabel, wilayas } from '../data/locations.js'
import { orderDeliveryPrice, orderDisplayTotal } from '../data/delivery.js'
import PushGuide from './PushGuide.jsx'
import { guideDismissed, notificationPermission, registerPushWorker, subscribeStaffPush } from './push.js'
import { orderStatuses } from '../data/orders.js'
import {
  createOrderNote,
  deleteCategory,
  deleteOrder,
  deleteOrderNote,
  deleteProduct,
  deleteStaffMember,
  loadAdminOrder,
  saveCategory,
  saveOrderItems,
  saveOrderStatus,
  saveProduct,
  saveSettings,
  saveStaffMember,
  setOrderNoteHandled,
  moveProduct,
  moveCategory,
} from '../data/store.js'
import { useApi, pageFromParams, paramOr, withPage, writeListQuery } from '../lib/useApi.js'
import { useHashRoute } from '../lib/route.js'
import Pager from '../components/Pager.jsx'
import { categoryImages, resolveCategoryImage } from '../data/categoryImages.js'
import { allowedStatuses, canSetStatus } from '../data/orderFlow.js'
import { clearSession, readSession, sessionStillValid, writeSession } from '../data/staff.js'
import { callApi, publicErrorMessage, readStaffToken } from '../lib/api.js'
import { navigate } from '../lib/route.js'
import { asI18n, emptyI18n, i18nFilled, trimI18n, useLang } from '../lib/i18n.js'
import { prepareImagePair } from '../lib/mockUpload.js'
import { discardImagekitUrls, uploadPreparedPair } from '../lib/imagekitUpload.js'
import Toggle from '../components/Toggle.jsx'
import QtyStepper from '../components/QtyStepper.jsx'
import BusyDialog from '../components/BusyDialog.jsx'
import { IconChevron, IconClose, IconFilter, IconSearch } from '../components/Icons.jsx'
import ImageUpload from './ImageUpload.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import CategoryImagePicker from '../components/CategoryImagePicker.jsx'
import I18nFields from '../components/I18nFields.jsx'
import LangSwitch from '../components/LangSwitch.jsx'
import { AdminListSkeleton } from '../components/Skeleton.jsx'
import PhoneText from '../components/PhoneText.jsx'

const ORDERS_PER_PAGE = 6

function telHref(phone) {
  return `tel:${String(phone || '').replace(/[^\d+]/g, '')}`
}

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '')
}

function searchNeedle(query) {
  return String(query || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function orderDay(order) {
  return parseOrderDate(order?.createdAt) || parseOrderDate(order?.dateIso) || parseOrderDate(order?.date)
}

function inDateRange(order, range) {
  if (!range || range === 'all') return true
  const day = orderDay(order)
  if (!day) return false
  const start = startOfDay(day)
  const today = startOfDay()
  if (range === 'today') return start.getTime() === today.getTime()
  if (range === 'week') {
    const from = new Date(today)
    from.setDate(from.getDate() - 6)
    return start >= from && start <= today
  }
  if (range === 'month') {
    const from = new Date(today)
    from.setDate(from.getDate() - 29)
    return start >= from && start <= today
  }
  if (range === 'thisMonth') {
    return start.getFullYear() === today.getFullYear() && start.getMonth() === today.getMonth()
  }
  return true
}

function orderMatchesQuery(order, query, lang) {
  const needle = searchNeedle(query)
  if (!needle) return true
  const phoneNeedle = digitsOnly(query)
  if (phoneNeedle.length >= 2 && digitsOnly(order.phone).includes(phoneNeedle)) return true
  const hay = foldText(
    [order.id, order.customer, order.phone, orderWilayaLabel(order, lang), orderCommuneLabel(order, lang)].join(' '),
  )
  return hay.includes(needle)
}

function AdminSearch({ value, onChange, placeholder }) {
  return (
    <label className="admin-search">
      <IconSearch />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
    </label>
  )
}

function FilterChips({ label, value, options, onChange }) {
  return (
    <div className="filter-group">
      <span>{label}</span>
      <div className="filter-chips" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            className={`filter-chip${value === option.id ? ' is-active' : ''}`}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function resultLabel(t, count) {
  return count > 1 ? t('admin.resultMany', { count }) : t('admin.resultOne', { count })
}

function orderWilayaCode(order) {
  return findWilaya(order?.wilayaCode || order?.wilaya)?.code || String(order?.wilayaCode || order?.wilaya || '')
}

function AdminToolbar({ query, onQuery, placeholder, filterCount, onOpenFilters, countLabel }) {
  const { t } = useLang()
  return (
    <div className="admin-toolbar">
      <AdminSearch value={query} onChange={onQuery} placeholder={placeholder} />
      {onOpenFilters && (
        <button className={`filter-open${filterCount ? ' is-active' : ''}`} type="button" onClick={onOpenFilters}>
          <IconFilter />
          <span>{t('admin.filters')}</span>
          {filterCount > 0 && <b>{filterCount}</b>}
        </button>
      )}
      <p className="muted-note">{countLabel}</p>
    </div>
  )
}

function ActiveFilters({ items }) {
  if (!items.length) return null
  return (
    <div className="active-filters">
      {items.map((item) => (
        <button key={item.id} className="active-filter" type="button" onClick={item.onRemove}>
          <span>{item.label}</span>
          <em aria-hidden="true">×</em>
        </button>
      ))}
    </div>
  )
}

function FilterSheet({ open, title, canClear, onClear, onClose, children }) {
  const { t } = useLang()

  useEffect(() => {
    if (!open) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="filter-sheet-root">
      <button className="filter-sheet-overlay" type="button" aria-label={t('confirm.close')} onClick={onClose} />
      <div className="filter-sheet" role="dialog" aria-modal="true" aria-labelledby="filter-sheet-title">
        <div className="filter-sheet-head">
          <h2 id="filter-sheet-title">{title}</h2>
          <button className="icon-btn" type="button" aria-label={t('confirm.close')} onClick={onClose}>
            <IconClose />
          </button>
        </div>
        <div className="filter-sheet-body">{children}</div>
        <div className="filter-sheet-foot">
          <button className="btn btn-soft" type="button" disabled={!canClear} onClick={onClear}>
            {t('admin.clearFilters')}
          </button>
          <button className="btn btn-dark" type="button" onClick={onClose}>
            {t('admin.showResults')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function WilayaFilter({ value, onChange }) {
  const { t, lang } = useLang()
  const [query, setQuery] = useState('')
  const options = useMemo(() => {
    const needle = searchNeedle(query)
    const list = wilayas.map((wilaya) => ({
      id: wilaya.code,
      label: `${wilaya.code} · ${locationLabel(wilaya, lang)}`,
      search: locationSearch(wilaya),
    }))
    const filtered = needle
      ? list.filter((option) => searchNeedle(option.search).includes(needle) || searchNeedle(option.label).includes(needle))
      : list
    return [{ id: 'all', label: t('admin.allWilayas'), search: '' }, ...filtered]
  }, [query, lang, t])

  return (
    <div className="filter-group">
      <span>{t('admin.filterWilaya')}</span>
      <AdminSearch value={query} onChange={setQuery} placeholder={t('admin.searchWilaya')} />
      <div className="wilaya-filter-list" role="listbox" aria-label={t('admin.filterWilaya')}>
        {options.map((option) => (
          <button
            key={option.id}
            className={`wilaya-filter-option${value === option.id ? ' is-active' : ''}`}
            type="button"
            role="option"
            aria-selected={value === option.id}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function lineKey(item, index) {
  return `${item.productId || item.name?.fr || item.name}-${item.size}-${item.colorId || item.color?.fr || item.color || ''}-${index}`
}

function emptyColor(id = `couleur-${Date.now()}`) {
  return {
    id,
    name: emptyI18n(),
    hex: '#e3a0ae',
    image: '',
    focus: 'center',
    savedImage: '',
    savedImageSmall: '',
    pendingBlob: null,
    pendingSmallBlob: null,
    uploadStatus: 'idle',
    uploadProgress: 0,
    uploadError: '',
  }
}

function optionalI18nOk(value) {
  const current = asI18n(value)
  const any = Boolean(current.fr.trim() || current.en.trim() || current.ar.trim())
  return !any || i18nFilled(value)
}

function sizeLabel(size, t) {
  return size === 'Unique' ? t('size.Unique') : size
}

function AdminLogin({ onLogin }) {
  const { t } = useLang()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    let result
    try {
      result = await onLogin(username, password)
    } finally {
      setBusy(false)
    }
    if (result?.ok) return
    if (result?.message === 'Too many requests') {
      setError(t('admin.loginRate'))
      return
    }
    if (result?.message && result.message !== 'Unauthorized') {
      setError(publicErrorMessage(result.message, t))
      return
    }
    setError(t('admin.loginError'))
  }

  return (
    <main className="admin-login">
      <form className="admin-login-card" onSubmit={handleSubmit}>
        <div className="admin-login-lang">
          <LangSwitch />
        </div>
        <img src="./logo.webp" alt="Dido Shop" />
        <p className="eyebrow">{t('admin.loginEyebrow')}</p>
        <h1>{t('admin.loginTitle')}</h1>
        <p>{t('admin.loginIntro')}</p>
        <label>
          {t('admin.username')}
          <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
        </label>
        <label>
          {t('admin.password')}
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-dark" type="submit" disabled={busy}>
          {busy ? t('admin.loginBusy') : t('admin.login')}
        </button>
        <a href="#/">{t('admin.backShop')}</a>
      </form>
    </main>
  )
}

function ChartBars({ items = [] }) {
  const max = Math.max(...items.map((item) => item.value), 1)
  return (
    <div className="chart-bars">
      {items.map((item) => (
        <div className="chart-row" key={item.label}>
          <span>{item.label}</span>
          <div className="chart-track">
            <div className="chart-fill" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
          <strong>{item.display ?? item.value}</strong>
        </div>
      ))}
    </div>
  )
}

function FormStep({ n, title, note }) {
  const { t } = useLang()
  return (
    <div className="form-step">
      <span className="step-num">{n}</span>
      <div>
        <p className="step-kicker">{t('admin.step', { n })}</p>
        <h2>{title}</h2>
        {note && <p className="muted-note">{note}</p>}
      </div>
    </div>
  )
}

function FlagCheck({ checked, label, onChange }) {
  return (
    <button
      className={`flag-check${checked ? ' is-on' : ''}`}
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span className="flag-box" aria-hidden="true" />
      {label}
    </button>
  )
}

export default function AdminApp({ path }) {
  const { t, loc, lang } = useLang()
  const route = useHashRoute()
  const [reload, setReload] = useState(0)
  const [session, setSession] = useState(() => {
    const current = readSession()
    return sessionStillValid(current) ? current : null
  })
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState('')
  const [pushGuide, setPushGuide] = useState(false)
  const isAdmin = session?.role === 'admin'
  const isConfirmer = session?.role === 'confirmer'

  const rawSection = path.split('/')[2]
  const section = isConfirmer ? 'commandes' : rawSection || 'accueil'
  const adminSections = ['accueil', 'commandes', 'notes', 'confirmateurs', 'produits', 'categories', 'reglages', 'limites']
  const unknownAdminPage = isAdmin && Boolean(rawSection) && !adminSections.includes(section)
  const detailId = isConfirmer
    ? path.startsWith('/admin/commandes/')
      ? path.split('/')[3]
      : undefined
    : path.split('/')[3]

  const noteOrderId = section === 'notes' && detailId ? route.params.get('commande') || '' : ''
  const dashboardReq = useApi('admin.dashboard', {}, [lang, reload], Boolean(session && isAdmin && section === 'accueil'))
  const productReq = useApi(
    'admin.product.get',
    { id: detailId },
    [lang, reload, detailId],
    Boolean(session && isAdmin && section === 'produits' && detailId && detailId !== 'nouveau'),
  )
  const categoryReq = useApi(
    'admin.category.get',
    { id: detailId },
    [lang, reload, detailId],
    Boolean(session && isAdmin && section === 'categories' && detailId && detailId !== 'nouveau'),
  )
  const categoryOptionsReq = useApi(
    'admin.categories.options',
    {},
    [lang, reload],
    Boolean(session && isAdmin && section === 'produits' && Boolean(detailId)),
  )
  const adminSettingsReq = useApi('admin.settings.get', {}, [lang, reload], Boolean(session && isAdmin && section === 'reglages'))
  const moneyRows = dashboardReq.payload?.orderMoney || []
  const activeMoney = moneyRows.filter((order) => order.status !== 'Annulée')
  const localRevenue = activeMoney.reduce((sum, order) => sum + orderDisplayTotal(order), 0)
  const stats = {
    ...(dashboardReq.payload || {}),
    revenue: moneyRows.length ? localRevenue : dashboardReq.payload?.revenue,
    average: moneyRows.length
      ? activeMoney.length
        ? Math.round(localRevenue / activeMoney.length)
        : 0
      : dashboardReq.payload?.average,
    statuses: (dashboardReq.payload?.statuses || []).map((item) => ({
      ...item,
      label: t(`status.${item.status}`),
    })),
  }

  useEffect(() => {
    if (!session) return
    if (!sessionStillValid(session)) {
      clearSession()
      setSession(null)
      return
    }
    let cancelled = false
    callApi('staff.session').then((result) => {
      if (cancelled) return
      if (!result.ok) {
        clearSession()
        setSession(null)
      }
    })
    return () => {
      cancelled = true
    }
  }, [session])

  useEffect(() => {
    if (session?.role === 'confirmer' && !path.startsWith('/admin/commandes')) {
      navigate('/admin/commandes')
    }
  }, [session, path])

  useEffect(() => {
    if (!session) return undefined
    registerPushWorker().catch(() => {})
    if (notificationPermission() === 'granted') {
      subscribeStaffPush().catch(() => {})
      return undefined
    }
    if (notificationPermission() === 'default' && !guideDismissed()) setPushGuide(true)
    return undefined
  }, [session])

  async function login(username, password) {
    const result = await callApi(
      'staff.login',
      { username: String(username || '').trim(), password: String(password || '') },
      '',
    )
    if (!result.ok || !result.payload?.token || !result.payload?.session) {
      return { ok: false, message: result.message || '' }
    }
    const next = { ...result.payload.session, token: result.payload.token }
    writeSession(next)
    setSession(next)
    setReload((value) => value + 1)
    navigate(next.role === 'confirmer' ? '/admin/commandes' : '/admin')
    if (notificationPermission() !== 'granted') setPushGuide(true)
    return { ok: true }
  }

  async function logout() {
    await callApi('staff.logout', { token: readStaffToken() })
    clearSession()
    setSession(null)
    navigate('/admin')
  }

  function flash(message) {
    setSaved(message)
    window.clearTimeout(flash.timer)
    flash.timer = window.setTimeout(() => setSaved(''), 2200)
  }

  async function runBusy(label, work) {
    setBusy(label)
    try {
      return await work()
    } finally {
      setBusy('')
    }
  }

  const [detailOrder, setDetailOrder] = useState(null)
  const [detailNote, setDetailNote] = useState(null)
  const [detailProducts, setDetailProducts] = useState([])
  const [detailSettings, setDetailSettings] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  function applyDetailPayload(payload) {
    if (!payload?.order) return
    setDetailOrder(payload.order)
    if (Array.isArray(payload.products)) setDetailProducts(payload.products)
    if (payload.settings) setDetailSettings(payload.settings)
    if (payload.note) setDetailNote(payload.note)
  }

  useEffect(() => {
    if (!session || !detailId || (section !== 'commandes' && section !== 'notes')) {
      setDetailOrder(null)
      setDetailNote(null)
      setDetailProducts([])
      setDetailSettings(null)
      setDetailLoading(false)
      setDetailError('')
      return undefined
    }
    let cancelled = false
    const orderId = section === 'notes' ? noteOrderId : detailId
    if (!orderId) {
      setDetailOrder(null)
      setDetailNote(null)
      setDetailLoading(false)
      return undefined
    }
    setDetailLoading(true)
    setDetailError('')
    loadAdminOrder(orderId).then((result) => {
      if (cancelled) return
      setDetailLoading(false)
      if (!result.ok || !result.payload?.order) {
        setDetailOrder(null)
        setDetailNote(null)
        setDetailError(result.message || '')
        return
      }
      applyDetailPayload(result.payload)
      if (section === 'notes') {
        const found = result.payload.note || (result.payload.order.staffNotes || []).find((item) => item.id === detailId)
        setDetailNote(found || null)
      }
    })
    return () => {
      cancelled = true
    }
  }, [session, section, detailId, noteOrderId, lang, reload])

  if (!session) return <AdminLogin onLogin={login} />

  const selectedOrder = detailOrder?.id === detailId ? detailOrder : null
  const selectedNote =
    detailOrder && detailId
      ? {
          order: detailOrder,
          note: detailNote?.id === detailId ? detailNote : (detailOrder.staffNotes || []).find((item) => item.id === detailId),
        }
      : null
  const selectedProduct = productReq.payload?.product || null
  const selectedCategory = categoryReq.payload?.category || null
  const settings = detailSettings || { shopOpen: true }
  const bump = () => setReload((value) => value + 1)

  return (
    <div className={`admin-shell${isConfirmer ? ' is-confirmer' : ''}`}>
      <aside className={`admin-nav${isConfirmer ? ' admin-nav-confirm' : ''}`}>
        <a className="admin-brand" href={isConfirmer ? '#/admin/commandes' : '#/admin'}>
          <img src="./logo.webp" alt="" />
          <span>{t('admin.brand')}</span>
        </a>
        <LangSwitch tone="dark" />
        {isAdmin && (
          <nav className="admin-nav-links" aria-label={t('admin.brand')}>
            <a className={section === 'accueil' ? 'is-active' : ''} href="#/admin">
              {t('admin.dashboard')}
            </a>
            <a className={section === 'commandes' ? 'is-active' : ''} href="#/admin/commandes">
              {t('admin.orders')}
            </a>
            <a className={section === 'notes' ? 'is-active' : ''} href="#/admin/notes">
              {t('admin.notes')}
            </a>
            <a className={section === 'confirmateurs' ? 'is-active' : ''} href="#/admin/confirmateurs">
              {t('admin.confirmers')}
            </a>
            <a className={section === 'produits' ? 'is-active' : ''} href="#/admin/produits">
              {t('admin.products')}
            </a>
            <a className={section === 'categories' ? 'is-active' : ''} href="#/admin/categories">
              {t('admin.categories')}
            </a>
            <a className={section === 'reglages' ? 'is-active' : ''} href="#/admin/reglages">
              {t('admin.settings')}
            </a>
            <a className={section === 'limites' ? 'is-active' : ''} href="#/admin/limites">
              {t('admin.limits')}
            </a>
          </nav>
        )}
        <div className="admin-nav-foot">
          <a href="#/">{t('admin.viewShop')}</a>
          <button className="text-btn" type="button" onClick={logout}>
            {t('admin.logout')}
          </button>
        </div>
      </aside>

      <main className="admin-main">
        {saved && <p className="admin-flash">{saved}</p>}

        {isAdmin && section === 'accueil' && dashboardReq.loading && <AdminListSkeleton />}
        {isAdmin && section === 'accueil' && !dashboardReq.loading && dashboardReq.error && (
          <p className="form-error">{publicErrorMessage(dashboardReq.error, t) || t('admin.loadError')}</p>
        )}
        {isAdmin && section === 'accueil' && !dashboardReq.loading && dashboardReq.payload && (
          <Dashboard stats={stats} orders={stats.latestOrders || []} products={stats.unavailableProducts || []} />
        )}

        {isAdmin && section === 'limites' && <UsageBoard />}

        {section === 'commandes' && !detailId && <OrdersBoard reload={reload} />}

        {section === 'commandes' && detailId && selectedOrder && (
          <OrderDetail
            key={selectedOrder.id}
            order={selectedOrder}
            products={detailProducts}
            settings={settings}
            session={session}
            onStatus={async (status) => {
              if (!canSetStatus(selectedOrder.status, status, session.role)) return
              await runBusy(t('admin.busyStatus'), async () => {
                const result = await saveOrderStatus(selectedOrder.id, status)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                applyDetailPayload(result.payload)
                flash(t('admin.statusSaved'))
              })
            }}
            onSaveItems={async (nextOrder) => {
              return runBusy(t('admin.busy'), async () => {
                const result = await saveOrderItems(selectedOrder.id, nextOrder.items)
                if (!result.ok) {
                  flash(result.message)
                  return false
                }
                applyDetailPayload(result.payload)
                flash(t('admin.itemsSaved'))
                return true
              })
            }}
            onAddNote={async (text) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await createOrderNote(selectedOrder.id, text)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                applyDetailPayload(result.payload)
                flash(t('admin.noteSaved'))
              })
            }}
            onDeleteNote={async (noteId) => {
              if (!isAdmin) return
              await runBusy(t('admin.busy'), async () => {
                const result = await deleteOrderNote(selectedOrder.id, noteId)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                applyDetailPayload(result.payload)
                flash(t('admin.noteDeleted'))
              })
            }}
            onDelete={async () => {
              if (!isAdmin) return
              const result = await runBusy(t('admin.busy'), () => deleteOrder(selectedOrder.id))
              if (!result.ok) {
                flash(result.message)
                return
              }
              try {
                const last = JSON.parse(localStorage.getItem('dido-order') || sessionStorage.getItem('dido-order') || 'null')
                if (last?.id === selectedOrder.id) {
                  localStorage.removeItem('dido-order')
                  sessionStorage.removeItem('dido-order')
                }
              } catch {
                localStorage.removeItem('dido-order')
                sessionStorage.removeItem('dido-order')
              }
              flash(t('admin.orderDeleted'))
              navigate('/admin/commandes')
            }}
          />
        )}

        {section === 'commandes' && detailId && detailLoading && <AdminListSkeleton />}
        {section === 'commandes' && detailId && !detailLoading && !selectedOrder && (
          <div className="admin-missing">
            <p>{t('admin.orderMissing')}</p>
            <a className="btn btn-soft" href="#/admin/commandes">
              {t('admin.orders')}
            </a>
          </div>
        )}

        {isAdmin && section === 'notes' && !detailId && (
          <NotesBoard
            reload={reload}
            onToggle={async (orderId, noteId, handled) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await setOrderNoteHandled(orderId, noteId, handled)
                if (!result.ok) flash(result.message)
                else bump()
              })
            }}
            onDelete={async (orderId, noteId) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await deleteOrderNote(orderId, noteId)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                bump()
                flash(t('admin.noteDeleted'))
              })
            }}
          />
        )}

        {isAdmin && section === 'notes' && detailId && selectedNote?.note && (
          <NoteDetail
            order={detailOrder?.id === selectedNote.order.id ? detailOrder : selectedNote.order}
            note={selectedNote.note}
            products={detailProducts}
            settings={settings}
            session={session}
            onStatus={async (status) => {
              if (!canSetStatus(selectedNote.order.status, status, session.role)) return
              await runBusy(t('admin.busyStatus'), async () => {
                const result = await saveOrderStatus(selectedNote.order.id, status)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                applyDetailPayload(result.payload)
                flash(t('admin.statusSaved'))
              })
            }}
            onSaveItems={async (nextOrder) => {
              return runBusy(t('admin.busy'), async () => {
                const result = await saveOrderItems(selectedNote.order.id, nextOrder.items)
                if (!result.ok) {
                  flash(result.message)
                  return false
                }
                applyDetailPayload(result.payload)
                flash(t('admin.itemsSaved'))
                return true
              })
            }}
            onAddNote={async (text) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await createOrderNote(selectedNote.order.id, text)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                applyDetailPayload(result.payload)
                flash(t('admin.noteSaved'))
              })
            }}
            onToggle={async (handled) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await setOrderNoteHandled(selectedNote.order.id, selectedNote.note.id, handled)
                if (!result.ok) flash(result.message)
                else applyDetailPayload(result.payload)
              })
            }}
            onDeleteNote={async (noteId) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await deleteOrderNote(selectedNote.order.id, noteId)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                flash(t('admin.noteDeleted'))
                if (noteId === selectedNote.note.id) navigate('/admin/notes')
                else applyDetailPayload(result.payload)
              })
            }}
            onDeleteOrder={async () => {
              const result = await runBusy(t('admin.busy'), () => deleteOrder(selectedNote.order.id))
              if (!result.ok) {
                flash(result.message)
                return
              }
              try {
                const last = JSON.parse(localStorage.getItem('dido-order') || sessionStorage.getItem('dido-order') || 'null')
                if (last?.id === selectedNote.order.id) {
                  localStorage.removeItem('dido-order')
                  sessionStorage.removeItem('dido-order')
                }
              } catch {
                localStorage.removeItem('dido-order')
                sessionStorage.removeItem('dido-order')
              }
              flash(t('admin.orderDeleted'))
              navigate('/admin/notes')
            }}
          />
        )}

        {isAdmin && section === 'notes' && detailId && detailLoading && <AdminListSkeleton />}
        {isAdmin && section === 'notes' && detailId && !detailLoading && (!detailOrder || !selectedNote?.note) && (
          <>
            <a className="admin-back" href="#/admin/notes">
              {t('admin.backNotes')}
            </a>
            <p>{t('admin.noteMissing')}</p>
          </>
        )}

        {isAdmin && section === 'confirmateurs' && (
          <StaffBoard
            reload={reload}
            onChanged={bump}
            onAdd={async (person) => {
              return runBusy(t('admin.busy'), async () => {
                const result = await saveStaffMember(person)
                if (!result.ok) {
                  flash(result.message)
                  return false
                }
                bump()
                flash(t('admin.staffSaved'))
                return true
              })
            }}
            onToggle={async (person) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await saveStaffMember({ id: person.id, active: person.active === false })
                if (!result.ok) flash(result.message)
                else {
                  bump()
                  flash(t('admin.staffSaved'))
                }
              })
            }}
            onDelete={async (person) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await deleteStaffMember(person.id)
                if (!result.ok) flash(result.message)
                else {
                  bump()
                  flash(t('admin.staffSaved'))
                }
              })
            }}
          />
        )}

        {isAdmin && section === 'produits' && !detailId && (
          <ProductsBoard reload={reload} />
        )}

        {isAdmin && section === 'produits' && detailId && (productReq.loading || categoryOptionsReq.loading) && (
          <AdminListSkeleton />
        )}
        {isAdmin &&
          section === 'produits' &&
          detailId &&
          detailId !== 'nouveau' &&
          !productReq.loading &&
          !selectedProduct && (
            <div className="admin-missing">
              <p>{t('admin.productMissing')}</p>
              <a className="btn btn-soft" href="#/admin/produits">
                {t('admin.products')}
              </a>
            </div>
          )}
        {isAdmin &&
          section === 'produits' &&
          detailId &&
          !productReq.loading &&
          !categoryOptionsReq.loading &&
          (detailId === 'nouveau' || selectedProduct) && (
          <ProductForm
            key={detailId}
            product={detailId === 'nouveau' ? null : selectedProduct}
            categories={categoryOptionsReq.payload?.categories || []}
            onSave={async (product) => {
              const result = await saveProduct(product)
              if (!result.ok) {
                flash(result.message)
                return false
              }
              flash(t('admin.productSaved'))
              navigate('/admin/produits')
              return true
            }}
            onDelete={async (product) => {
              const result = await runBusy(t('admin.busy'), () => deleteProduct(product.id))
              if (!result.ok) {
                flash(result.message)
                return
              }
              try {
                const cart = JSON.parse(localStorage.getItem('dido-cart') || '[]')
                localStorage.setItem(
                  'dido-cart',
                  JSON.stringify(cart.filter((line) => line.productId !== product.id)),
                )
              } catch {
                /* cart is optional */
              }
              flash(t('admin.productDeleted'))
              navigate('/admin/produits')
            }}
          />
        )}

        {isAdmin && section === 'categories' && !detailId && (
          <CategoriesBoard reload={reload} />
        )}

        {isAdmin && section === 'categories' && detailId && detailId !== 'nouveau' && categoryReq.loading && (
          <AdminListSkeleton />
        )}
        {isAdmin && section === 'categories' && detailId && detailId !== 'nouveau' && !categoryReq.loading && !selectedCategory && (
          <div className="admin-missing">
            <p>{t('admin.categoryMissing')}</p>
            <a className="btn btn-soft" href="#/admin/categories">
              {t('admin.categories')}
            </a>
          </div>
        )}
        {isAdmin && section === 'categories' && detailId && (detailId === 'nouveau' || (!categoryReq.loading && selectedCategory)) && (
          <CategoryForm
            key={detailId}
            category={detailId === 'nouveau' ? null : selectedCategory}
            productCount={categoryReq.payload?.product_count || 0}
            onSave={async (category) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await saveCategory(category)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                flash(t('admin.categorySaved'))
                navigate('/admin/categories')
              })
            }}
            onDelete={async (category) => {
              const linked = (categoryReq.payload?.product_count || 0) > 0
              if (linked) {
                flash(t('admin.categoryBlocked'))
                return
              }
              const result = await runBusy(t('admin.busy'), () => deleteCategory(category.id))
              if (!result.ok) {
                flash(result.message)
                return
              }
              flash(t('admin.categoryDeleted'))
              navigate('/admin/categories')
            }}
          />
        )}

        {isAdmin && section === 'reglages' && adminSettingsReq.loading && <AdminListSkeleton />}
        {isAdmin && section === 'reglages' && !adminSettingsReq.loading && adminSettingsReq.error && (
          <p className="form-error">{publicErrorMessage(adminSettingsReq.error, t) || t('admin.loadError')}</p>
        )}
        {isAdmin && section === 'reglages' && adminSettingsReq.payload?.settings && (
          <SettingsForm
            key={`${adminSettingsReq.payload?.settings?.shopOpen}-${lang}`}
            settings={adminSettingsReq.payload?.settings || { hours: emptyI18n(), heroKicker: emptyI18n(), heroTitle: emptyI18n(), heroSeason: emptyI18n(), heroText: emptyI18n(), shopOpen: true }}
            onSave={async (settings) => {
              await runBusy(t('admin.busy'), async () => {
                const result = await saveSettings(settings)
                if (!result.ok) {
                  flash(result.message)
                  return
                }
                flash(t('admin.settingsSaved'))
              })
            }}
          />
        )}
        {unknownAdminPage && (
          <div className="admin-missing">
            <p>{t('admin.pageMissing')}</p>
            <a className="btn btn-soft" href="#/admin">
              {t('admin.dashboard')}
            </a>
          </div>
        )}
      </main>
      <BusyDialog open={Boolean(busy)} label={busy || t('admin.busy')} />
      {pushGuide && <PushGuide onClose={() => setPushGuide(false)} />}
    </div>
  )
}

function formatBytes(bytes, t) {
  const value = Number(bytes || 0)
  if (value >= 1024 * 1024 * 1024) return t('admin.unitGb', { value: (value / (1024 * 1024 * 1024)).toFixed(2) })
  if (value >= 1024 * 1024) return t('admin.unitMb', { value: (value / (1024 * 1024)).toFixed(1) })
  if (value >= 1024) return t('admin.unitKb', { value: Math.round(value / 1024) })
  return t('admin.unitB', { value })
}

function UsageMeter({ label, used, limit, t }) {
  const ratio = limit > 0 ? Math.min(1, used / limit) : 0
  const percent = Math.round(ratio * 100)
  const warn = ratio >= 0.8
  return (
    <article className={`admin-panel usage-card${warn ? ' is-warn' : ''}`}>
      <header>
        <h2>{label}</h2>
        <strong>{percent}%</strong>
      </header>
      <div className="usage-meter" aria-hidden="true">
        <span style={{ width: `${Math.max(percent, used > 0 ? 2 : 0)}%` }} />
      </div>
      <p className="usage-note">{t('admin.planUsed', { used: formatBytes(used, t), limit: formatBytes(limit, t) })}</p>
      <p className="usage-note">{warn ? t('admin.planWarn') : t('admin.planOk')}</p>
    </article>
  )
}

function UsageBoard() {
  const { t } = useLang()
  const [usage, setUsage] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    callApi('admin.usage').then((result) => {
      if (cancelled) return
      if (!result.ok) {
        setError(result.message || t('admin.planUnknown'))
        return
      }
      setUsage(result.payload)
    })
    return () => {
      cancelled = true
    }
  }, [t])

  const imagekit = usage?.imagekit?.ok ? usage.imagekit : null

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.follow')}</p>
          <h1>{t('admin.limits')}</h1>
        </div>
      </div>
      <p className="admin-guide">{t('admin.limitsGuide')}</p>
      {error && <p className="form-error">{error}</p>}
      {!usage && !error && <AdminListSkeleton rows={3} />}

      <section className="admin-panel">
        <h2>{t('admin.planSupabase')}</h2>
        <p className="usage-note">{t('admin.planNote')}</p>
        {usage && (
          <div className="usage-grid">
            <UsageMeter
              label={t('admin.planDatabase')}
              used={Number(usage.databaseBytes || 0)}
              limit={Number(usage.databaseLimitBytes || 500 * 1024 * 1024)}
              t={t}
            />
          </div>
        )}
        <ul className="limit-list">
          <li>{t('admin.limitDb')}</li>
          <li>{t('admin.limitEgress')}</li>
          <li>{t('admin.limitCachedEgress')}</li>
          <li>{t('admin.limitStorage')}</li>
          <li>{t('admin.limitFunctions')}</li>
          <li>{t('admin.limitPause')}</li>
        </ul>
        <div className="usage-links">
          <a className="btn btn-soft" href="https://supabase.com/dashboard/org/_/usage" target="_blank" rel="noreferrer">
            {t('admin.openSupabaseUsage')}
          </a>
        </div>
      </section>

      <section className="admin-panel">
        <h2>{t('admin.planImagekit')}</h2>
        <p className="usage-note">{t('admin.imagekitNote')}</p>
        {usage && imagekit && (
          <div className="usage-grid">
            <UsageMeter
              label={t('admin.planBandwidth')}
              used={Number(imagekit.bandwidthBytes || 0)}
              limit={Number(imagekit.bandwidthLimitBytes || 20 * 1024 * 1024 * 1024)}
              t={t}
            />
            <UsageMeter
              label={t('admin.planMedia')}
              used={Number(imagekit.storageBytes || 0)}
              limit={Number(imagekit.storageLimitBytes || 3 * 1024 * 1024 * 1024)}
              t={t}
            />
          </div>
        )}
        {usage && !imagekit && <p className="usage-note">{t('admin.imagekitUnknown')}</p>}
        <ul className="limit-list">
          <li>{t('admin.limitIkBandwidth')}</li>
          <li>{t('admin.limitIkStorage')}</li>
          <li>{t('admin.limitIkReset')}</li>
        </ul>
        <div className="usage-links">
          <a className="btn btn-soft" href="https://imagekit.io/dashboard/analytics/overall-usage" target="_blank" rel="noreferrer">
            {t('admin.openImagekitUsage')}
          </a>
        </div>
      </section>
    </>
  )
}

function Dashboard({ stats, orders, products }) {
  const { t, loc, lang } = useLang()
  const unavailable = products

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.overview')}</p>
          <h1>{t('admin.dashboard')}</h1>
        </div>
        <a className="btn btn-soft admin-action" href="#/admin/commandes">
          {t('admin.seeOrders')}
        </a>
      </div>

      <div className="kpi-grid">
        <article className="kpi-card kpi-dark">
          <span>{t('admin.revenue')}</span>
          <strong>{formatPrice(stats.revenue, lang)}</strong>
          <small>{t('admin.revenueNote')}</small>
        </article>
        <article className="kpi-card">
          <span>{t('admin.orders')}</span>
          <strong>{stats.orders}</strong>
          <small>{t('admin.newOrders', { count: stats.fresh, s: stats.fresh > 1 ? 's' : '' })}</small>
        </article>
        <article className="kpi-card">
          <span>{t('admin.avgCart')}</span>
          <strong>{formatPrice(stats.average, lang)}</strong>
          <small>{t('admin.deliveredCount', { count: stats.delivered, s: stats.delivered > 1 ? 's' : '' })}</small>
        </article>
        <article className="kpi-card">
          <span>{t('admin.catalog')}</span>
          <strong>{stats.products}</strong>
          <small>
            {t('admin.catalogNote', {
              categories: stats.categories,
              unavailable: stats.unavailable,
              s: stats.unavailable > 1 ? 's' : '',
            })}
          </small>
        </article>
      </div>

      <div className="admin-charts">
        <section className="admin-panel">
          <h2>{t('admin.statusChart')}</h2>
          <ChartBars items={stats.statuses || []} />
        </section>
        <section className="admin-panel">
          <h2>{t('admin.deliveryModes')}</h2>
          <div className="split-stats">
            <div>
              <span>{t('checkout.home')}</span>
              <strong>{stats.home}</strong>
            </div>
            <div>
              <span>{t('checkout.desk')}</span>
              <strong>{stats.desk}</strong>
            </div>
          </div>
          <ChartBars
            items={[
              { label: t('admin.homeShort'), value: stats.home },
              { label: t('admin.deskShort'), value: stats.desk },
            ]}
          />
        </section>
        <section className="admin-panel">
          <h2>{t('admin.topWilayas')}</h2>
          <ChartBars items={stats.topWilayas || []} />
        </section>
      </div>

      <div className="admin-panel">
        <h2>{t('admin.latestOrders')}</h2>
        <OrderTable orders={orders.slice(0, 6)} />
      </div>

      {unavailable.length > 0 && (
        <div className="admin-panel">
          <h2>{t('admin.unavailableList')}</h2>
          <div className="unavailable-list">
            {unavailable.map((product) => (
              <a key={product.id} href={`#/admin/produits/${product.id}`}>
                {loc(product.name)}
              </a>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function OrdersBoard({ reload = 0 }) {
  const { t, lang } = useLang()
  const route = useHashRoute()
  const page = pageFromParams(route.params)
  const query = route.params.get('q') || ''
  const status = paramOr(route.params, 'status')
  const dateRange = paramOr(route.params, 'date')
  const wilaya = paramOr(route.params, 'wilaya')
  const delivery = paramOr(route.params, 'delivery')
  const [draft, setDraft] = useState(query)

  const [filtersOpen, setFiltersOpen] = useState(false)
  const listReq = useApi(
    'admin.orders.list',
    { page, query, status, dateRange, wilaya, delivery },
    [lang, reload, page, query, status, dateRange, wilaya, delivery],
  )
  const orders = listReq.payload?.orders || []
  const filtered = orders
  useEffect(() => {
    setDraft(query)
  }, [query])
  useEffect(() => {
    const pageCount = listReq.payload?.page_count || 1
    if (listReq.payload && page > pageCount) navigate(withPage('/admin/commandes', route.params, pageCount))
  }, [listReq.payload, page, route.params])

  function setFilter(patch, replace = false) {
    writeListQuery('/admin/commandes', route.params, patch, { replace })
  }

  const canClear = status !== 'all' || dateRange !== 'all' || wilaya !== 'all' || delivery !== 'all'
  const filterCount = [status, dateRange, wilaya, delivery].filter((value) => value !== 'all').length
  const filterKey = [query, status, dateRange, wilaya, delivery].join('|')
  const dateLabels = {
    today: t('admin.dateToday'),
    week: t('admin.dateWeek'),
    month: t('admin.dateMonth'),
    thisMonth: t('admin.dateThisMonth'),
  }
  const selectedWilaya = wilayas.find((item) => item.code === wilaya)
  const activeFilters = [
    status !== 'all' && { id: 'status', label: t(`status.${status}`), onRemove: () => setFilter({ status: 'all' }) },
    dateRange !== 'all' && { id: 'date', label: dateLabels[dateRange], onRemove: () => setFilter({ date: 'all' }) },
    delivery !== 'all' && {
      id: 'delivery',
      label: delivery === 'desk' ? t('admin.deskShort') : t('admin.homeShort'),
      onRemove: () => setFilter({ delivery: 'all' }),
    },
    wilaya !== 'all' && {
      id: 'wilaya',
      label: selectedWilaya ? locationLabel(selectedWilaya, lang) : wilaya,
      onRemove: () => setFilter({ wilaya: 'all' }),
    },
  ].filter(Boolean)

  function clearFilters() {
    setFilter({ status: 'all', date: 'all', wilaya: 'all', delivery: 'all' })
  }

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.follow')}</p>
          <h1>{t('admin.orders')}</h1>
        </div>
      </div>
      <AdminToolbar
        query={draft}
        onQuery={(value) => {
          setDraft(value)
          setFilter({ q: value }, true)
        }}
        placeholder={t('admin.searchOrders')}
        filterCount={filterCount}
        onOpenFilters={() => setFiltersOpen(true)}
        countLabel={listReq.loading ? t('boot.loading') : resultLabel(t, listReq.payload?.Item_count || 0)}
      />
      <ActiveFilters items={activeFilters} />
      <FilterSheet
        open={filtersOpen}
        title={t('admin.filters')}
        canClear={canClear}
        onClear={clearFilters}
        onClose={() => setFiltersOpen(false)}
      >
        <FilterChips
          label={t('admin.filterStatus')}
          value={status}
          onChange={(value) => setFilter({ status: value })}
          options={[
            { id: 'all', label: t('admin.filterAll') },
            ...orderStatuses.map((item) => ({ id: item, label: t(`status.${item}`) })),
          ]}
        />
        <FilterChips
          label={t('admin.filterDate')}
          value={dateRange}
          onChange={(value) => setFilter({ date: value })}
          options={[
            { id: 'all', label: t('admin.filterAll') },
            { id: 'today', label: t('admin.dateToday') },
            { id: 'week', label: t('admin.dateWeek') },
            { id: 'month', label: t('admin.dateMonth') },
            { id: 'thisMonth', label: t('admin.dateThisMonth') },
          ]}
        />
        <FilterChips
          label={t('admin.filterDelivery')}
          value={delivery}
          onChange={(value) => setFilter({ delivery: value })}
          options={[
            { id: 'all', label: t('admin.filterAll') },
            { id: 'home', label: t('admin.homeShort') },
            { id: 'desk', label: t('admin.deskShort') },
          ]}
        />
        <WilayaFilter value={wilaya} onChange={(value) => setFilter({ wilaya: value })} />
      </FilterSheet>
      <div className="admin-panel">
        {listReq.loading ? (
          <AdminListSkeleton />
        ) : listReq.error ? (
          <p className="form-error">{publicErrorMessage(listReq.error, t) || t('admin.loadError')}</p>
        ) : (
          <PaginatedOrders
            orders={filtered}
            page={listReq.payload?.page || page}
            pageCount={listReq.payload?.page_count || 1}
            onPage={(next) => {
              const params = new URLSearchParams(route.params)
              navigate(withPage('/admin/commandes', params, next))
            }}
            emptyLabel={orders.length === 0 ? t('admin.noOrders') : t('admin.noFilterMatch')}
          />
        )}
      </div>
    </>
  )
}

function ProductsBoard({ reload = 0 }) {
  const { t, loc, lang } = useLang()
  const route = useHashRoute()
  const page = pageFromParams(route.params)
  const query = route.params.get('q') || ''
  const availability = paramOr(route.params, 'availability')
  const category = paramOr(route.params, 'category')
  const [draft, setDraft] = useState(query)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [localReload, setLocalReload] = useState(0)
  const [moveError, setMoveError] = useState('')
  const [movingId, setMovingId] = useState('')
  const listReq = useApi('admin.products.list', { page, query, availability, category }, [lang, reload, localReload, page, query, availability, category])
  const optionsReq = useApi('admin.categories.options', {}, [lang, reload])
  const categories = [{ id: 'nouveautes', name: t('flag.Nouveauté') }, ...(optionsReq.payload?.categories || [])]
  const filtered = listReq.payload?.products || []
  useEffect(() => {
    setDraft(query)
  }, [query])
  useEffect(() => {
    const pageCount = listReq.payload?.page_count || 1
    if (listReq.payload && page > pageCount) navigate(withPage('/admin/produits', route.params, pageCount))
  }, [listReq.payload, page, route.params])

  function setFilter(patch, replace = false) {
    writeListQuery('/admin/produits', route.params, patch, { replace })
  }

  const canClear = availability !== 'all' || category !== 'all'
  const filterCount = [availability, category].filter((value) => value !== 'all').length
  const selectedCategory = categories.find((item) => item.id === category)
  const activeFilters = [
    availability !== 'all' && {
      id: 'availability',
      label: availability === 'unavailable' ? t('admin.unavailable') : t('admin.available'),
      onRemove: () => setFilter({ availability: 'all' }),
    },
    category !== 'all' && {
      id: 'category',
      label: selectedCategory ? loc(selectedCategory.name) : category,
      onRemove: () => setFilter({ category: 'all' }),
    },
  ].filter(Boolean)

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.catalog')}</p>
          <h1>{t('admin.products')}</h1>
        </div>
        <a className="btn btn-dark" href="#/admin/produits/nouveau">
          {t('admin.addProduct')}
        </a>
      </div>
      <AdminToolbar
        query={draft}
        onQuery={(value) => {
          setDraft(value)
          setFilter({ q: value }, true)
        }}
        placeholder={t('admin.searchProducts')}
        filterCount={filterCount}
        onOpenFilters={() => setFiltersOpen(true)}
        countLabel={listReq.loading ? t('boot.loading') : resultLabel(t, listReq.payload?.Item_count || 0)}
      />
      <ActiveFilters items={activeFilters} />
      {moveError && <p className="form-error">{moveError}</p>}
      <FilterSheet
        open={filtersOpen}
        title={t('admin.filters')}
        canClear={canClear}
        onClear={() => setFilter({ availability: 'all', category: 'all' })}
        onClose={() => setFiltersOpen(false)}
      >
        <FilterChips
          label={t('admin.filterAvailability')}
          value={availability}
          onChange={(value) => setFilter({ availability: value })}
          options={[
            { id: 'all', label: t('admin.filterAll') },
            { id: 'available', label: t('admin.available') },
            { id: 'unavailable', label: t('admin.unavailable') },
          ]}
        />
        <FilterChips
          label={t('admin.filterCategory')}
          value={category}
          onChange={(value) => setFilter({ category: value })}
          options={[
            { id: 'all', label: t('admin.filterAll') },
            ...categories.map((item) => ({ id: item.id, label: loc(item.name) })),
          ]}
        />
      </FilterSheet>
      {listReq.loading ? (
        <AdminListSkeleton />
      ) : listReq.error ? (
        <p className="form-error">{publicErrorMessage(listReq.error, t) || t('admin.loadError')}</p>
      ) : filtered.length === 0 ? (
        <p className="muted-note">{t('admin.noFilterMatch')}</p>
      ) : (
        <div className="admin-product-grid">
          {filtered.map((product) => {
            const cover = product.image ? { image: product.image, focus: product.focus || 'center' } : productCover(product)
            return (
              <article className="admin-product" key={product.id}>
                <a className="admin-product-link" href={`#/admin/produits/${product.id}`}>
                  <img src={shopImageSrc(cover.image, 240)} alt="" style={{ objectPosition: cover.focus }} />
                  <div>
                    <strong>{loc(product.name)}</strong>
                    <span>{formatPrice(product.price, lang)}</span>
                    <em className={product.available === false ? 'is-off' : 'is-on'}>
                      {product.available === false ? t('admin.unavailable') : t('admin.available')}
                    </em>
                  </div>
                </a>
                <div className="admin-move">
                  <button
                    className="btn btn-soft"
                    type="button"
                    disabled={Boolean(movingId)}
                    onClick={async () => {
                      setMovingId(product.id)
                      setMoveError('')
                      const result = await moveProduct(product.id, 'up')
                      setMovingId('')
                      if (!result.ok) setMoveError(publicErrorMessage(result.message, t) || t('admin.moveFailed'))
                      else setLocalReload((value) => value + 1)
                    }}
                  >
                    {t('admin.moveUp')}
                  </button>
                  <button
                    className="btn btn-soft"
                    type="button"
                    disabled={Boolean(movingId)}
                    onClick={async () => {
                      setMovingId(product.id)
                      setMoveError('')
                      const result = await moveProduct(product.id, 'down')
                      setMovingId('')
                      if (!result.ok) setMoveError(publicErrorMessage(result.message, t) || t('admin.moveFailed'))
                      else setLocalReload((value) => value + 1)
                    }}
                  >
                    {t('admin.moveDown')}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <Pager
        page={listReq.payload?.page || page}
        pageCount={listReq.payload?.page_count || 1}
        onPage={(next) => navigate(withPage('/admin/produits', route.params, next))}
      />
    </>
  )
}

function CategoriesBoard({ reload = 0 }) {
  const { t, loc, lang } = useLang()
  const route = useHashRoute()
  const page = pageFromParams(route.params)
  const query = route.params.get('q') || ''
  const [draft, setDraft] = useState(query)
  const [localReload, setLocalReload] = useState(0)
  const [moveError, setMoveError] = useState('')
  const [movingId, setMovingId] = useState('')
  const listReq = useApi('admin.categories.list', { page, query }, [lang, reload, localReload, page, query])
  const filtered = listReq.payload?.categories || []
  useEffect(() => {
    setDraft(query)
  }, [query])
  useEffect(() => {
    const pageCount = listReq.payload?.page_count || 1
    if (listReq.payload && page > pageCount) navigate(withPage('/admin/categories', route.params, pageCount))
  }, [listReq.payload, page, route.params])

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.catalog')}</p>
          <h1>{t('admin.categories')}</h1>
        </div>
        <a className="btn btn-dark" href="#/admin/categories/nouveau">
          {t('admin.addCategory')}
        </a>
      </div>
      <AdminToolbar
        query={draft}
        onQuery={(value) => {
          setDraft(value)
          writeListQuery('/admin/categories', route.params, { q: value }, { replace: true })
        }}
        placeholder={t('admin.searchCategories')}
        countLabel={listReq.loading ? t('boot.loading') : resultLabel(t, listReq.payload?.Item_count || 0)}
      />
      {moveError && <p className="form-error">{moveError}</p>}
      {listReq.loading ? (
        <AdminListSkeleton />
      ) : listReq.error ? (
        <p className="form-error">{publicErrorMessage(listReq.error, t) || t('admin.loadError')}</p>
      ) : filtered.length === 0 ? (
        <p className="muted-note">{t('admin.noFilterMatch')}</p>
      ) : (
        <div className="admin-category-grid">
          {filtered.map((category) => {
            const count = category.product_count || 0
            return (
              <article className="admin-category" key={category.id}>
                <a className="admin-category-link" href={`#/admin/categories/${category.id}`}>
                  <img src={shopImageSrc(category.image, 240)} alt="" />
                  <div>
                    <strong>{loc(category.name)}</strong>
                    <span>{loc(category.detail)}</span>
                    <em>{count > 1 ? t('admin.pieceMany', { count }) : t('admin.pieceOne', { count })}</em>
                  </div>
                </a>
                <div className="admin-move">
                  <button
                    className="btn btn-soft"
                    type="button"
                    disabled={Boolean(movingId)}
                    onClick={async () => {
                      setMovingId(category.id)
                      setMoveError('')
                      const result = await moveCategory(category.id, 'up')
                      setMovingId('')
                      if (!result.ok) setMoveError(publicErrorMessage(result.message, t) || t('admin.moveFailed'))
                      else setLocalReload((value) => value + 1)
                    }}
                  >
                    {t('admin.moveUp')}
                  </button>
                  <button
                    className="btn btn-soft"
                    type="button"
                    disabled={Boolean(movingId)}
                    onClick={async () => {
                      setMovingId(category.id)
                      setMoveError('')
                      const result = await moveCategory(category.id, 'down')
                      setMovingId('')
                      if (!result.ok) setMoveError(publicErrorMessage(result.message, t) || t('admin.moveFailed'))
                      else setLocalReload((value) => value + 1)
                    }}
                  >
                    {t('admin.moveDown')}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <Pager
        page={listReq.payload?.page || page}
        pageCount={listReq.payload?.page_count || 1}
        onPage={(next) => navigate(withPage('/admin/categories', route.params, next))}
      />
    </>
  )
}

function PaginatedOrders({ orders, resetKey = '', emptyLabel, page: serverPage, pageCount, onPage }) {
  const { t, lang } = useLang()
  const [page, setPage] = useState(1)
  const pages = pageCount || Math.max(1, Math.ceil(orders.length / ORDERS_PER_PAGE))
  const current = serverPage || Math.min(page, pages)
  const slice = serverPage ? orders : orders.slice((current - 1) * ORDERS_PER_PAGE, current * ORDERS_PER_PAGE)
  const rtl = lang === 'ar'

  useEffect(() => {
    setPage(1)
  }, [resetKey])

  useEffect(() => {
    if (page > pages) setPage(pages)
  }, [page, pages])

  if (orders.length === 0) return <p className="muted-note">{emptyLabel || t('admin.noOrders')}</p>

  return (
    <>
      <OrderTable orders={slice} />
      {pages > 1 && (
        <div className="pager">
          <button
            className="pager-btn"
            type="button"
            disabled={current <= 1}
            aria-label={t('admin.prevPage')}
            onClick={() => (onPage ? onPage(current - 1) : setPage(current - 1))}
          >
            <IconChevron direction={rtl ? 'right' : 'left'} />
          </button>
          <span className="pager-label">
            {t('admin.pageWord')} <bdi>{current}</bdi> {t('admin.pageOfWord')} <bdi>{pages}</bdi>
          </span>
          <button
            className="pager-btn"
            type="button"
            disabled={current >= pages}
            aria-label={t('admin.nextPage')}
            onClick={() => (onPage ? onPage(current + 1) : setPage(current + 1))}
          >
            <IconChevron direction={rtl ? 'left' : 'right'} />
          </button>
        </div>
      )}
    </>
  )
}

function OrderTable({ orders }) {
  const { t, lang } = useLang()

  function openOrder(order) {
    navigate(`/admin/commandes/${order.id}`)
  }

  return (
    <>
      <div className="order-card-list">
        {orders.map((order) => (
          <article className="admin-order-card" key={order.id}>
            <span className="order-card-top">
              <strong>{order.id}</strong>
              <span className={`status-pill status-${order.status}`}>{t(`status.${order.status}`)}</span>
            </span>
            <span>{order.customer}</span>
            {order.phone && <PhoneText value={order.phone} />}
            <span>
              {orderWilayaLabel(order, lang)} · {formatPrice(orderDisplayTotal(order), lang)}
            </span>
            <button
              className="btn btn-dark order-open-btn"
              type="button"
              aria-label={t('admin.openOrder', { id: order.id })}
              onClick={() => openOrder(order)}
            >
              {t('admin.open')}
            </button>
          </article>
        ))}
      </div>
      <div className="table-scroll order-table">
        <table>
          <thead>
            <tr>
              <th>{t('admin.colId')}</th>
              <th>{t('admin.colCustomer')}</th>
              <th>{t('admin.colWilaya')}</th>
              <th>{t('admin.colTotal')}</th>
              <th>{t('admin.colStatus')}</th>
              <th>{t('admin.colOpen')}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="order-row">
                <td>{order.id}</td>
                <td>
                  {order.customer}
                  {order.phone && (
                    <>
                      <br />
                      <PhoneText value={order.phone} />
                    </>
                  )}
                </td>
                <td>{orderWilayaLabel(order, lang)}</td>
                <td>{formatPrice(orderDisplayTotal(order), lang)}</td>
                <td>
                  <span className={`status-pill status-${order.status}`}>{t(`status.${order.status}`)}</span>
                </td>
                <td>
                  <button
                    className="btn btn-dark order-open-btn"
                    type="button"
                    aria-label={t('admin.openOrder', { id: order.id })}
                    onClick={() => openOrder(order)}
                  >
                    {t('admin.open')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function orderMath(items, products, order) {
  const lines = items.map((item) => {
    const product = findOrderProduct(products, item)
    return {
      ...item,
      product,
      qty: item.qty,
      packageCoeff: product?.packageCoeff,
    }
  })
  const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0)
  const packages = packageCount(lines.filter((line) => line.qty > 0))
  const deliveryPrice = orderDeliveryPrice(order, packages)
  return { subtotal, packages, deliveryPrice, total: subtotal + (deliveryPrice || 0) }
}

function historyText(event, t) {
  if (event.action === 'created') return t('admin.historyCreated')
  if (event.action === 'status') {
    return t('admin.historyStatus', {
      name: event.actorName,
      from: t(`status.${event.from}`),
      to: t(`status.${event.to}`),
    })
  }
  if (event.action === 'items') return t('admin.historyItems', { name: event.actorName })
  if (event.action === 'note') return t('admin.historyNote', { name: event.actorName })
  return event.actorName
}

function formatWhen(iso, lang) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-DZ' : lang === 'en' ? 'en-GB' : 'fr-DZ', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function OrderDetail({
  order,
  products,
  settings,
  session,
  onStatus,
  onSaveItems,
  onAddNote,
  onDeleteNote,
  onDelete,
  backHref = '#/admin/commandes',
  backLabel,
  hideBack = false,
  focusNoteId = '',
}) {
  const { t, loc, lang } = useLang()
  const isAdmin = session?.role === 'admin'
  const canEditItems = isAdmin || session?.role === 'confirmer'
  const nextStatuses = allowedStatuses(order.status, session?.role)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(order.items)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [note, setNote] = useState('')
  const [pendingNote, setPendingNote] = useState(null)

  const [matches, setMatches] = useState([])
  const [lineProducts, setLineProducts] = useState(products)
  useEffect(() => {
    setLineProducts(products)
    if (products.length) return undefined
    const ids = [...new Set((order.items || []).map((item) => item.productId).filter(Boolean))]
    if (!ids.length) return undefined
    let cancelled = false
    callApi('shop.cart', { productIds: ids }).then((result) => {
      if (!cancelled && result.ok) setLineProducts(result.payload?.products || [])
    })
    return () => {
      cancelled = true
    }
  }, [products, order.id, lang])
  useEffect(() => {
    if (!searchOpen && !editing) return undefined
    let cancelled = false
    callApi('admin.products.search', { query }).then((result) => {
      if (!cancelled && result.ok) setMatches(result.payload?.products || [])
    })
    return () => {
      cancelled = true
    }
  }, [query, searchOpen, editing, lang])
  const editProducts = [...lineProducts, ...matches.filter((product) => !lineProducts.some((item) => item.id === product.id))]
  const liveTotals = orderMath(editing ? draft : order.items, editProducts, order)
  const storedSubtotal = order.subtotal ?? order.items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0)
  const storedPackages = order.packages ?? liveTotals.packages
  const storedDelivery = orderDeliveryPrice(order, storedPackages)
  const totals = editing
    ? liveTotals
    : {
        subtotal: storedSubtotal,
        packages: storedPackages,
        deliveryPrice: storedDelivery,
        total: storedSubtotal + (storedDelivery || 0),
      }
  const pieceCount = (editing ? draft : order.items).reduce((sum, item) => sum + Number(item.qty || 0), 0)

  function startEdit() {
    setDraft(order.items.map((item) => ({ ...item })))
    setQuery('')
    setSearchOpen(false)
    setError('')
    setEditing(true)
  }

  function updateDraft(index, patch) {
    setDraft((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)))
    setError('')
  }

  function removeDraft(index) {
    setDraft((current) => current.filter((_, itemIndex) => itemIndex !== index))
    setError('')
  }

  function addProduct(product) {
    const color = product.colors?.find((item) => item.id === product.mainColorId) || product.colors?.[0]
    const size = defaultSize(product)
    setDraft((current) => {
      const existing = current.findIndex(
        (item) =>
          (item.productId === product.id || sameI18n(item.name, product.name)) &&
          item.size === size &&
          (item.colorId === color?.id || sameI18n(item.color, color?.name)),
      )
      if (existing >= 0) {
        return current.map((item, index) => (index === existing ? { ...item, qty: item.qty + 1 } : item))
      }
      return [
        ...current,
        {
          productId: product.id,
          colorId: color?.id || '',
          name: product.name,
          size,
          color: color?.name || emptyI18n(),
          qty: 1,
          price: product.price,
        },
      ]
    })
    setQuery('')
    setSearchOpen(false)
    setError('')
  }

  async function saveDraft() {
    if (draft.length === 0) {
      setError(t('admin.needItem'))
      return
    }
    const nextTotals = orderMath(draft, editProducts, order)
    const saved = await onSaveItems({
      ...order,
      items: draft,
      subtotal: nextTotals.subtotal,
      packages: nextTotals.packages,
      deliveryPrice: nextTotals.deliveryPrice,
      total: nextTotals.total,
    })
    if (saved) setEditing(false)
  }

  return (
    <>
      {!hideBack && (
        <a className="admin-back" href={backHref}>
          {backLabel || t('admin.backOrders')}
        </a>
      )}
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{orderDateLabel(order, lang)}</p>
          <h1>{order.id}</h1>
        </div>
        <span className={`status-pill status-${order.status}`}>{t(`status.${order.status}`)}</span>
      </div>

      <div className="admin-detail">
        <div className="admin-panel order-card">
          <h2>{t('admin.customer')}</h2>
          <dl className="order-facts">
            <div>
              <dt>{t('admin.name')}</dt>
              <dd>{order.customer}</dd>
            </div>
            <div>
              <dt>{t('admin.phone')}</dt>
              <dd>
                <PhoneText as="a" className="phone-link" href={telHref(order.phone)} value={order.phone} />
              </dd>
            </div>
            <div>
              <dt>{t('admin.wilaya')}</dt>
              <dd>{orderWilayaLabel(order, lang)}</dd>
            </div>
            <div>
              <dt>{t('admin.commune')}</dt>
              <dd>{orderCommuneLabel(order, lang) || '—'}</dd>
            </div>
            <div>
              <dt>{t('admin.delivery')}</dt>
              <dd>{t(`delivery.${deliveryKey(order.delivery)}`)}</dd>
            </div>
            <div>
              <dt>{t('admin.payment')}</dt>
              <dd>{t('admin.cod')}</dd>
            </div>
            <div>
              <dt>{t('admin.date')}</dt>
              <dd>{orderDateLabel(order, lang)}</dd>
            </div>
            <div>
              <dt>{t('admin.note')}</dt>
              <dd>{order.note || t('admin.noNote')}</dd>
            </div>
            <div>
              <dt>{t('admin.clientIp')}</dt>
              <dd className="phone-ltr" dir="ltr">{order.clientIp || '—'}</dd>
            </div>
            <div>
              <dt>{t('admin.forwardedFor')}</dt>
              <dd className="phone-ltr" dir="ltr">{order.forwardedFor || '—'}</dd>
            </div>
            <div>
              <dt>{t('admin.userAgent')}</dt>
              <dd>{order.userAgent || '—'}</dd>
            </div>
            <div>
              <dt>{t('admin.consent')}</dt>
              <dd>{order.consent === true ? t('admin.consentYes') : order.consent === false ? t('admin.consentNo') : '—'}</dd>
            </div>
          </dl>
        </div>

        <div className="admin-panel order-card">
          <div className="order-card-head">
            <h2>{t('admin.items')}</h2>
            {canEditItems && !editing && (
              <button className="btn btn-soft" type="button" onClick={startEdit}>
                {t('admin.editItems')}
              </button>
            )}
          </div>
          <div className="order-lines">
            {(editing ? draft : order.items).map((item, index) => {
              const product = findOrderProduct(editProducts, item)
              const color = findOrderColor(product, item)
              const cover = item.image
                ? { image: item.image, focus: item.focus || 'center' }
                : product
                  ? productCover(product, color?.id)
                  : null
              return (
                <article className="order-line" key={lineKey(item, index)}>
                  {cover ? <img src={shopImageSrc(cover.image, 240)} alt="" style={{ objectPosition: cover.focus }} /> : <span className="order-line-fallback" />}
                  <div>
                    <strong>{loc(item.name)}</strong>
                    <span>
                      {loc(item.color) ? `${loc(item.color)} · ` : ''}
                      {sizeLabel(item.size, t)} × {item.qty}
                    </span>
                    <em>{formatPrice(item.price * item.qty, lang)}</em>
                  </div>
                </article>
              )
            })}
          </div>
          <div className="order-totals">
            <div className="summary-row">
              <span>{t('admin.pieces')}</span>
              <strong>{pieceCount}</strong>
            </div>
            <div className="summary-row">
              <span>{t('admin.subtotal')}</span>
              <strong>{formatPrice(totals.subtotal, lang)}</strong>
            </div>
            <div className="summary-row">
              <span>{t('admin.packages')}</span>
              <strong>{formatPackages(totals.packages, t)}</strong>
            </div>
            <div className="summary-row">
              <span>{t('admin.delivery')}</span>
              <strong>
                {totals.deliveryPrice == null ? t('admin.deliveryUnavailable') : formatPrice(totals.deliveryPrice, lang)}
              </strong>
            </div>
            <div className="summary-row total">
              <span>{t('admin.total')}</span>
              <strong>{formatPrice(totals.total, lang)}</strong>
            </div>
          </div>
        </div>
      </div>

      {canEditItems && editing && (
        <section className="admin-panel order-editor">
          <div className="order-card-head">
            <div>
              <h2>{t('admin.editItems')}</h2>
              <p className="muted-note">{t('admin.editNote')}</p>
            </div>
          </div>

          <div className="order-search">
            <label className="order-search-bar">
              <IconSearch />
              <input
                value={query}
                placeholder={t('admin.searchAdd')}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setSearchOpen(true)
                }}
                onFocus={() => setSearchOpen(true)}
              />
            </label>
            {searchOpen && (
              <div className="order-search-results">
                {matches.length === 0 && <p className="muted-note">{t('admin.noMatch')}</p>}
                {matches.map((product) => {
                  const cover = productCover(product)
                  return (
                    <button className="order-search-item" key={product.id} type="button" onClick={() => addProduct(product)}>
                      <img src={shopImageSrc(cover.image, 240)} alt="" style={{ objectPosition: cover.focus }} />
                      <span>
                        <strong>{loc(product.name)}</strong>
                        <em>
                          {formatPrice(product.price, lang)} · {formatPackageFit(product.packageCoeff, t)}
                        </em>
                      </span>
                      <b>{t('admin.add')}</b>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="order-edit-list">
            {draft.map((item, index) => {
              const product = findOrderProduct(editProducts, item)
              const color = findOrderColor(product, item)
              const cover = product ? productCover(product, color?.id) : null
              const sizes = product?.sizes?.length ? product.sizes : [item.size]
              const colors = product?.colors || []
              return (
                <article className="order-edit-line" key={lineKey(item, index)}>
                  <div className="order-edit-top">
                    {cover ? <img src={shopImageSrc(cover.image, 240)} alt="" style={{ objectPosition: cover.focus }} /> : <span className="order-line-fallback" />}
                    <div>
                      <strong>{loc(item.name)}</strong>
                      <span>{formatPrice(item.price, lang)}</span>
                    </div>
                    <button className="text-btn" type="button" onClick={() => removeDraft(index)}>
                      {t('admin.remove')}
                    </button>
                  </div>

                  {colors.length > 0 && (
                    <div className="choice-block">
                      <span className="field-label">{t('admin.color')}</span>
                      <div className="color-row">
                        {colors.map((option) => (
                          <button
                            key={option.id}
                            className={`color-btn${(item.colorId || color?.id) === option.id ? ' is-active' : ''}`}
                            type="button"
                            onClick={() =>
                              updateDraft(index, {
                                productId: product.id,
                                colorId: option.id,
                                color: option.name,
                              })
                            }
                          >
                            <span style={{ background: option.hex }} />
                            {loc(option.name)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="choice-block">
                    <span className="field-label">{t('admin.size')}</span>
                    <div className="size-row">
                      {sizes.map((size) => (
                        <button
                          key={size}
                          className={`size-btn${item.size === size ? ' is-active' : ''}`}
                          type="button"
                          onClick={() => updateDraft(index, { productId: product?.id || item.productId, size })}
                        >
                          {sizeLabel(size, t)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="choice-block">
                    <span className="field-label">{t('admin.qty')}</span>
                    <QtyStepper value={item.qty} min={1} max={30} onChange={(qty) => updateDraft(index, { qty })} />
                  </div>
                </article>
              )
            })}
          </div>

          {error && <p className="form-error">{error}</p>}
          <div className="order-edit-actions">
            <button className="btn btn-dark" type="button" onClick={saveDraft}>
              {t('admin.saveItems')}
            </button>
            <button
              className="btn btn-soft"
              type="button"
              onClick={() => {
                setEditing(false)
                setError('')
              }}
            >
              {t('admin.cancel')}
            </button>
          </div>
        </section>
      )}

      <div className="admin-panel">
        <h2>{t('admin.status')}</h2>
        {isAdmin ? (
          <>
            <p className="muted-note">{t('admin.statusAdminHint')}</p>
            <div className="status-choices">
              {orderStatuses.map((status) => (
                <button
                  key={status}
                  className={`filter-chip${order.status === status ? ' is-active' : ''}`}
                  type="button"
                  onClick={() => onStatus(status)}
                >
                  {t(`status.${status}`)}
                </button>
              ))}
            </div>
          </>
        ) : nextStatuses.length === 0 ? (
          <p className="muted-note">{t('admin.statusLocked')}</p>
        ) : (
          <>
            <p className="muted-note">{t('admin.statusConfirmHint')}</p>
            <div className="status-choices">
              {nextStatuses.map((status) => (
                <button key={status} className="btn btn-dark" type="button" onClick={() => onStatus(status)}>
                  {t('admin.moveTo', { status: t(`status.${status}`) })}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="admin-panel">
        <h2>{t('admin.staffNotes')}</h2>
        <p className="muted-note">{t('admin.staffNotesHint')}</p>
        {(order.staffNotes || []).length === 0 && <p className="muted-note">{t('admin.noStaffNotes')}</p>}
        <div className="note-list">
          {(order.staffNotes || []).map((item) => (
            <article
              className={`note-card${item.handled ? ' is-handled' : ''}${item.id === focusNoteId ? ' is-focus' : ''}`}
              key={item.id}
            >
              <strong>{item.authorName}</strong>
              <span>{formatWhen(item.createdAt, lang)}</span>
              <p>{item.text}</p>
              <p className="muted-note">{item.handled ? t('admin.notesHandled') : t('admin.notesOpen')}</p>
              {isAdmin && (
                <div className="note-actions">
                  <button className="btn btn-danger btn-compact" type="button" onClick={() => setPendingNote(item)}>
                    {t('admin.deleteNote')}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
        <label className="note-form">
          {t('admin.addNote')}
          <textarea rows="3" value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <button
          className="btn btn-dark"
          type="button"
          disabled={!note.trim()}
          onClick={async () => {
            await onAddNote(note.trim())
            setNote('')
          }}
        >
          {t('admin.saveNote')}
        </button>
      </div>

      {isAdmin && (
        <div className="admin-panel">
          <h2>{t('admin.history')}</h2>
          {(order.history || []).length === 0 ? (
            <p className="muted-note">{t('admin.noHistory')}</p>
          ) : (
            <ol className="history-list">
              {[...(order.history || [])].reverse().map((event) => (
                <li key={event.id}>
                  <strong>{historyText(event, t)}</strong>
                  <span>{formatWhen(event.at, lang)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {isAdmin && (
        <div className="admin-panel danger-zone">
          <h2>{t('admin.deleteZone')}</h2>
          <p className="muted-note">{t('admin.deleteOrderNote')}</p>
          <button className="btn btn-danger" type="button" onClick={() => setConfirmOpen(true)}>
            {t('admin.deleteOrder')}
          </button>
        </div>
      )}

      {isAdmin && (
        <ConfirmDialog
          open={confirmOpen}
          title={t('admin.deleteOrderTitle')}
          text={t('admin.deleteOrderText', { id: order.id, name: order.customer })}
          confirmLabel={t('admin.deleteOrder')}
          onConfirm={() => {
            setConfirmOpen(false)
            onDelete()
          }}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
      {isAdmin && (
        <ConfirmDialog
          open={Boolean(pendingNote)}
          title={t('admin.deleteNoteTitle')}
          text={t('admin.deleteNoteText', { id: order.id })}
          confirmLabel={t('admin.deleteNote')}
          onConfirm={() => {
            const noteId = pendingNote?.id
            setPendingNote(null)
            if (noteId) onDeleteNote(noteId)
          }}
          onCancel={() => setPendingNote(null)}
        />
      )}
    </>
  )
}

function ProductForm({ product, categories, onSave, onDelete }) {
  const { t, loc } = useLang()
  const initialFlags = productFlags(product || {})
  const assignable = productCategories(categories)
  const [form, setForm] = useState({
    name: asI18n(product?.name),
    price: String(product?.price || 2500),
    category:
      product?.category && product.category !== 'nouveautes'
        ? product.category
        : assignable[0]?.id || 'pullovers',
    blurb: asI18n(product?.blurb),
    description: asI18n(product?.description),
    material: asI18n(product?.material),
    cut: asI18n(product?.cut),
    care: asI18n(product?.care),
    flags: initialFlags,
    available: product ? product.available !== false : true,
    packageCoeff: normalizeCoeff(product?.packageCoeff || { num: 1, den: 3 }),

    sizes: product?.sizes?.length ? product.sizes : ['S', 'M', 'L', 'XL'],
    mainColorId: product?.mainColorId || product?.colors?.[0]?.id || 'couleur-1',
    colors: product?.colors?.length
      ? product.colors.map((color) => ({
          ...color,
          name: asI18n(color.name),
          savedImage: color.image || '',
          savedImageSmall: color.imageSmall || '',
          pendingBlob: null,
          pendingSmallBlob: null,
          uploadStatus: color.image ? 'ready' : 'idle',
          uploadProgress: color.image ? 100 : 0,
          uploadError: '',
        }))
      : [emptyColor('couleur-1')],
  })
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [customDen, setCustomDen] = useState('6')
  const [customError, setCustomError] = useState('')
  const [progress, setProgress] = useState(null)
  const savedRef = useRef(false)
  const uploadedRef = useRef([])
  const formRef = useRef(form)
  formRef.current = form

  useEffect(() => {
    return () => {
      formRef.current.colors.forEach((color) => {
        if (String(color.image || '').startsWith('blob:')) URL.revokeObjectURL(color.image)
      })
      if (!savedRef.current && uploadedRef.current.length) {
        discardImagekitUrls(uploadedRef.current, readStaffToken())
      }
    }
  }, [])

  if (product === undefined) return <p>{t('admin.productMissing')}</p>

  const uploadsReady = form.colors.length > 0 && form.colors.every((color) => color.pendingBlob || color.savedImage || (color.image && !String(color.image).startsWith('blob:')))
  const saveDisabled = !uploadsReady || Boolean(progress)

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setError('')
  }

  function toggleSize(size) {
    setForm((current) => {
      const sizes = current.sizes.includes(size) ? current.sizes.filter((item) => item !== size) : [...current.sizes, size]
      return { ...current, sizes }
    })
  }

  function toggleFlag(flag) {
    setForm((current) => ({
      ...current,
      flags: current.flags.includes(flag) ? current.flags.filter((item) => item !== flag) : [...current.flags, flag],
    }))
  }

  function patchColor(colorId, patch) {
    setForm((current) => ({
      ...current,
      colors: current.colors.map((color) => (color.id === colorId ? { ...color, ...patch } : color)),
    }))
  }

  async function uploadColorImage(colorId, file) {
    if (!file?.type?.startsWith('image/')) {
      patchColor(colorId, { uploadStatus: 'error', uploadError: t('upload.needImage') })
      return
    }
    patchColor(colorId, { uploadStatus: 'uploading', uploadProgress: 0, uploadError: '' })
    try {
      const pair = await prepareImagePair(file)
      const preview = URL.createObjectURL(pair.large)
      setForm((current) => ({
        ...current,
        colors: current.colors.map((color) => {
          if (color.id !== colorId) return color
          if (String(color.image || '').startsWith('blob:')) URL.revokeObjectURL(color.image)
          return {
            ...color,
            pendingBlob: pair.large,
            pendingSmallBlob: pair.small,
            image: preview,
            uploadStatus: 'ready',
            uploadProgress: 100,
            uploadError: '',
          }
        }),
        mainColorId: current.colors.some((color) => color.id === current.mainColorId && (color.pendingBlob || color.savedImage || color.image))
          ? current.mainColorId
          : colorId,
      }))
    } catch (error) {
      const tooLarge = error instanceof Error && error.message === 'too-large'
      patchColor(colorId, {
        uploadStatus: 'error',
        uploadError: tooLarge ? t('upload.tooLarge') : t('upload.failed'),
      })
    }
  }

  async function submitProduct(event) {
    event.preventDefault()
    if (saveDisabled) {
      setError(t('admin.waitImages'))
      return
    }
    if (!i18nFilled(form.name) || !form.price || form.sizes.length === 0 || form.colors.length === 0) {
      setError(t('admin.needProduct'))
      return
    }
    if (!i18nFilled(form.blurb) || !i18nFilled(form.description) || !optionalI18nOk(form.material) || !optionalI18nOk(form.cut) || !optionalI18nOk(form.care)) {
      setError(t('admin.needI18n'))
      return
    }
    if (form.colors.some((color) => !i18nFilled(color.name) || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.hex) || !(color.pendingBlob || color.savedImage))) {
      setError(t('admin.needColor'))
      return
    }

    const pending = form.colors.filter((color) => color.pendingBlob)
    const totalSteps = pending.length + 1
    setProgress({ label: t('upload.progressPrepare'), value: 4 })
    const uploadedColors = []
    try {
      for (let index = 0; index < form.colors.length; index += 1) {
        const color = form.colors[index]
        let image = color.savedImage || ''
        let imageSmall = color.savedImageSmall || ''
        if (color.pendingBlob) {
          const pendingIndex = pending.findIndex((item) => item.id === color.id)
          setProgress({
            label: t('upload.progressUpload', { current: pendingIndex + 1, total: pending.length }),
            value: Math.round(((pendingIndex) / totalSteps) * 100),
          })
          const uploaded = await uploadPreparedPair(color.pendingBlob, color.pendingSmallBlob, {
            token: readStaffToken(),
            onProgress: (value) => {
              const base = pendingIndex / totalSteps
              setProgress({
                label: t('upload.progressUpload', { current: pendingIndex + 1, total: pending.length }),
                value: Math.round((base + value / 100 / totalSteps) * 100),
              })
            },
          })
          image = uploaded.image
          imageSmall = uploaded.imageSmall
          uploadedRef.current = [...uploadedRef.current, image, imageSmall]
          patchColor(color.id, {
            image,
            savedImage: image,
            savedImageSmall: imageSmall,
            pendingBlob: null,
            pendingSmallBlob: null,
            uploadStatus: 'ready',
            uploadProgress: 100,
          })
        }
        uploadedColors.push({
          id: color.id || slugify(color.name),
          name: trimI18n(color.name),
          hex: color.hex,
          image,
          imageSmall,
          focus: color.focus || 'center',
        })
      }

      setProgress({ label: t('upload.progressSave'), value: 92 })
      const mainColorId = uploadedColors.some((color) => color.id === form.mainColorId) ? form.mainColorId : uploadedColors[0].id
      const category = form.category === 'nouveautes' ? assignable[0]?.id || 'pullovers' : form.category
      const saved = await onSave({
        ...(product || {
          id: slugify(form.name),
          focus: 'center',
        }),
        name: trimI18n(form.name),
        price: Number(String(form.price).replace(/\s/g, '')),
        category,
        blurb: trimI18n(form.blurb),
        description: trimI18n(form.description),
        material: trimI18n(form.material),
        cut: trimI18n(form.cut),
        care: trimI18n(form.care),
        flags: form.flags,
        isNew: form.flags.includes('Nouveauté'),
        badge: form.flags[0] || '',
        available: form.available,
        sizes: form.sizes,
        colors: uploadedColors,
        mainColorId,
        packageCoeff: normalizeCoeff(form.packageCoeff),
      })
      if (!saved) {
        setProgress(null)
        setError(t('upload.saveFailed'))
        return
      }
      savedRef.current = true
      setProgress({ label: t('upload.progressSave'), value: 100 })
    } catch (uploadError) {
      const tooLarge = uploadError instanceof Error && uploadError.message === 'too-large'
      setProgress(null)
      setError(tooLarge ? t('upload.tooLarge') : t('upload.failed'))
    }
  }

  return (
    <form
      className="admin-form admin-form-wide"
      onSubmit={submitProduct}
    >
      <a className="admin-back" href="#/admin/produits">
        {t('admin.backProducts')}
      </a>
      <h1>{product ? t('admin.editProduct') : t('admin.newProduct')}</h1>
      <p className="admin-guide">{t('admin.formGuide')}</p>

      <section className="settings-block">
        <FormStep n={1} title={t('admin.info')} note={t('admin.infoNote')} />
        <I18nFields
          label={t('admin.name')}
          hint={t('admin.nameHint')}
          value={form.name}
          onChange={(value) => update('name', value)}
        />
        <label>
          <span className="field-head">
            <span>{t('admin.price')}</span>
            <span className="field-tag">{t('admin.required')}</span>
          </span>
          <input inputMode="numeric" value={form.price} onChange={(event) => update('price', event.target.value)} />
          <span className="field-hint">{t('admin.priceHint')}</span>
        </label>
        <div className="choice-block">
          <div className="field-head">
            <span className="field-label">{t('admin.category')}</span>
            <span className="field-tag">{t('admin.required')}</span>
          </div>
          <p className="field-hint">{t('admin.categoryHint')}</p>
          <div className="filter-row">
            {assignable.map((category) => (
              <button
                key={category.id}
                className={`filter-chip${form.category === category.id ? ' is-active' : ''}`}
                type="button"
                onClick={() => update('category', category.id)}
              >
                {loc(category.name)}
              </button>
            ))}
          </div>
        </div>
        <I18nFields
          label={t('admin.blurb')}
          hint={t('admin.blurbHint')}
          value={form.blurb}
          onChange={(value) => update('blurb', value)}
        />
        <I18nFields
          label={t('admin.description')}
          hint={t('admin.descriptionHint')}
          value={form.description}
          onChange={(value) => update('description', value)}
          multiline
          rows={4}
        />
      </section>

      <section className="settings-block">
        <FormStep n={2} title={t('admin.details')} note={t('admin.detailsNote')} />
        <I18nFields
          label={t('admin.material')}
          hint={t('admin.materialHint')}
          optional
          value={form.material}
          onChange={(value) => update('material', value)}
        />
        <I18nFields
          label={t('admin.cut')}
          hint={t('admin.cutHint')}
          optional
          value={form.cut}
          onChange={(value) => update('cut', value)}
        />
        <I18nFields
          label={t('admin.care')}
          hint={t('admin.careHint')}
          optional
          value={form.care}
          onChange={(value) => update('care', value)}
        />
      </section>

      <section className="settings-block">
        <FormStep n={3} title={t('admin.flags')} note={t('admin.flagsNote')} />
        <div className="flag-grid">
          {FLAG_OPTIONS.map((flag) => (
            <FlagCheck key={flag} label={t(`flag.${flag}`)} checked={form.flags.includes(flag)} onChange={() => toggleFlag(flag)} />
          ))}
        </div>
        <p className="field-hint">{t('admin.availableNote')}</p>
        <Toggle checked={form.available} onChange={(value) => update('available', value)} label={t('admin.productAvailable')} />
      </section>

      <section className="settings-block">
        <FormStep n={4} title={t('admin.packageVolume')} note={t('admin.packageNote')} />
        <div className="package-grid">
          {PACKAGE_OPTIONS.map((option) => {
            const active = piecesPerPackage(form.packageCoeff) === option.den
            return (
              <button
                key={option.den}
                className={`package-card${active ? ' is-active' : ''}`}
                type="button"
                onClick={() => update('packageCoeff', { num: option.num, den: option.den })}
              >
                <strong>{t(`pack.${option.den}.label`)}</strong>
                <span>{t(`pack.${option.den}.detail`)}</span>
                <em>{t(`pack.${option.den}.example`)}</em>
              </button>
            )
          })}
          <button
            className={`package-card${PACKAGE_OPTIONS.every((option) => piecesPerPackage(form.packageCoeff) !== option.den) ? ' is-active' : ''}`}
            type="button"
            onClick={() => {
              const current = piecesPerPackage(form.packageCoeff)
              setCustomDen(String(PACKAGE_OPTIONS.some((option) => option.den === current) ? 6 : current))
              setCustomError('')
              setCustomOpen(true)
            }}
          >
            <strong>{t('pack.custom.label')}</strong>
            <span>{t('pack.custom.detail')}</span>
            <em>{t('pack.custom.example')}</em>
          </button>
        </div>
        <p className="package-current">{t('admin.packageCurrent', { fit: formatPackageFit(form.packageCoeff, t) })}</p>
        {customOpen &&
          createPortal(
            <div className="confirm-root">
              <button className="confirm-overlay" type="button" aria-label={t('confirm.close')} onClick={() => setCustomOpen(false)} />
              <div className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="package-custom-title">
                <h2 id="package-custom-title">{t('admin.packageCustomTitle')}</h2>
                <p>{t('admin.packageCustomNote')}</p>
                <label className="package-custom">
                  <strong>1/</strong>
                  <input
                    inputMode="numeric"
                    value={customDen}
                    aria-label={t('admin.packageDen')}
                    onChange={(event) => {
                      setCustomDen(event.target.value.replace(/[^\d]/g, ''))
                      setCustomError('')
                    }}
                  />
                </label>
                {customError && <p className="form-error">{customError}</p>}
                <div className="confirm-actions">
                  <button
                    className="btn btn-dark"
                    type="button"
                    onClick={() => {
                      const den = Number(customDen)
                      if (!Number.isInteger(den) || den < 1 || den > 99) {
                        setCustomError(t('admin.packageCustomInvalid'))
                        return
                      }
                      update('packageCoeff', { num: 1, den })
                      setCustomOpen(false)
                    }}
                  >
                    {t('admin.packageCustomApply')}
                  </button>
                  <button className="btn btn-soft" type="button" onClick={() => setCustomOpen(false)}>
                    {t('admin.cancel')}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}
      </section>

      <section className="settings-block">
        <FormStep n={5} title={t('admin.sizes')} note={t('admin.sizesNote')} />
        <div className="size-row">
          {SIZE_OPTIONS.map((size) => (
            <button
              key={size}
              className={`size-btn${form.sizes.includes(size) ? ' is-active' : ''}`}
              type="button"
              onClick={() => toggleSize(size)}
            >
              {sizeLabel(size, t)}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-block">
        <div className="admin-heading">
          <FormStep n={6} title={t('admin.colors')} note={t('admin.colorsNote')} />
          <button
            className="btn btn-soft"
            type="button"
            onClick={() => update('colors', [...form.colors, emptyColor()])}
          >
            {t('admin.addColor')}
          </button>
        </div>
        {form.colors.map((color) => (
          <div className="color-editor" key={color.id}>
            <div className="color-editor-head">
              <span className="color-dot" style={{ background: color.hex }} />
              {form.colors.length > 1 && (
                <button
                  className="text-btn"
                  type="button"
                  onClick={() =>
                    setForm((current) => {
                      const colors = current.colors.filter((item) => item.id !== color.id)
                      return {
                        ...current,
                        colors,
                        mainColorId: current.mainColorId === color.id ? colors[0]?.id : current.mainColorId,
                      }
                    })
                  }
                >
                  {t('admin.remove')}
                </button>
              )}
            </div>
            <I18nFields
              label={t('admin.colorName')}
              hint={t('admin.colorNameHint')}
              value={color.name}
              onChange={(value) => patchColor(color.id, { name: value })}
            />
            <div className="swatch-row">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  className={`swatch${color.hex === preset.hex ? ' is-active' : ''}`}
                  type="button"
                  aria-label={loc(preset.name)}
                  title={loc(preset.name)}
                  style={{ background: preset.hex }}
                  onClick={() =>
                    patchColor(color.id, {
                      hex: preset.hex,
                      name: i18nFilled(color.name) ? color.name : preset.name,
                    })
                  }
                />
              ))}
            </div>
            <label>
              {t('admin.hex')}
              <input
                value={color.hex}
                onChange={(event) => patchColor(color.id, { hex: event.target.value })}
                placeholder="#e3a0ae"
              />
            </label>
            <ImageUpload
              image={color.image}
              status={color.uploadStatus}
              progress={color.uploadProgress}
              error={color.uploadError}
              label={t('admin.photo', { name: loc(color.name) || t('admin.photoFallback') })}
              onSelect={(file) => uploadColorImage(color.id, file)}
            />
          </div>
        ))}
      </section>

      <section className="settings-block">
        <FormStep n={7} title={t('admin.mainImage')} note={t('admin.mainNote')} />
        <div className="main-image-choice">
          {form.colors.map((color) => (
            <button
              key={color.id}
              className={`main-image-tile${form.mainColorId === color.id ? ' is-active' : ''}`}
              type="button"
              disabled={!(color.pendingBlob || color.savedImage || color.image)}
              onClick={() => update('mainColorId', color.id)}
            >
              {color.image ? <img src={color.image} alt="" /> : <span className="main-image-empty">{t('admin.waiting')}</span>}
              <strong>{loc(color.name) || t('admin.unnamedColor')}</strong>
              <em>{form.mainColorId === color.id ? t('admin.mainImageLabel') : t('admin.choose')}</em>
            </button>
          ))}
        </div>
      </section>

      <div className="admin-save-bar">
        {error && <p className="form-error">{error}</p>}
        {!uploadsReady && <p className="muted-note">{t('admin.saveLocked')}</p>}
        <button className="btn btn-dark" type="submit" disabled={saveDisabled}>
          {t('admin.save')}
        </button>
      </div>
      {product && (
        <div className="danger-zone">
          <p className="muted-note">{t('admin.deleteProductNote')}</p>
          <button className="btn btn-danger" type="button" onClick={() => setConfirmOpen(true)}>
            {t('admin.deleteProduct')}
          </button>
        </div>
      )}
      <ConfirmDialog
        open={confirmOpen}
        title={t('admin.deleteProductTitle')}
        text={product ? t('admin.deleteProductText', { name: loc(product.name) }) : ''}
        confirmLabel={t('admin.deleteProduct')}
        onConfirm={() => {
          setConfirmOpen(false)
          onDelete(product)
        }}
        onCancel={() => setConfirmOpen(false)}
      />
      {progress && createPortal(
        <div className="busy-root" role="alertdialog" aria-modal="true" aria-live="assertive" aria-label={progress.label}>
          <div className="busy-card upload-progress-card">
            <p>{progress.label}</p>
            <i className="image-upload-bar" aria-hidden="true">
              <b style={{ width: `${progress.value}%` }} />
            </i>
            <strong>{progress.value}%</strong>
          </div>
        </div>,
        document.body,
      )}
    </form>
  )
}

function CategoryForm({ category, productCount = 0, onSave, onDelete }) {
  const { t, loc } = useLang()
  const [form, setForm] = useState({
    name: asI18n(category?.name),
    detail: asI18n(category?.detail),
    image: resolveCategoryImage(category?.image, category?.id),
  })
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const selectedImage = categoryImages.find((item) => item.src === form.image)

  if (category === undefined) return <p>{t('admin.categoryMissing')}</p>

  const saveDisabled = !form.image

  return (
    <form
      className="admin-form admin-form-wide"
      onSubmit={(event) => {
        event.preventDefault()
        if (!i18nFilled(form.name) || !i18nFilled(form.detail)) {
          setError(t('admin.needCategory'))
          return
        }
        if (saveDisabled) {
          setError(t('admin.needCategoryImage'))
          return
        }
        onSave({
          ...(category || { id: slugify(form.name) }),
          name: trimI18n(form.name),
          detail: trimI18n(form.detail),
          image: form.image,
        })
      }}
    >
      <a className="admin-back" href="#/admin/categories">
        {t('admin.backCategories')}
      </a>
      <h1>{category ? t('admin.editCategory') : t('admin.newCategory')}</h1>
      <p className="admin-guide">{t('admin.categoryGuide')}</p>
      <I18nFields
        label={t('admin.name')}
        hint={t('admin.categoryNameHint')}
        value={form.name}
        onChange={(value) => setForm((current) => ({ ...current, name: value }))}
      />
      <I18nFields
        label={t('admin.shortText')}
        hint={t('admin.categoryTextHint')}
        value={form.detail}
        onChange={(value) => setForm((current) => ({ ...current, detail: value }))}
      />
      <div className="choice-block">
        <div className="field-head">
          <span className="field-label">{t('admin.categoryImage')}</span>
          <span className="field-tag">{t('admin.required')}</span>
        </div>
        <p className="field-hint">{t('admin.categoryImageHint')}</p>
        <div className="category-image-preview">
          {form.image ? <img src={form.image} alt="" /> : <span className="category-image-empty">{t('admin.needCategoryImage')}</span>}
          <div>
            <strong>{selectedImage ? loc(selectedImage.label) : t('admin.categoryImage')}</strong>
            <button className="btn btn-soft" type="button" onClick={() => setPickerOpen(true)}>
              {t('admin.chooseCategoryImage')}
            </button>
          </div>
        </div>
      </div>
      <CategoryImagePicker
        open={pickerOpen}
        value={form.image}
        onClose={() => setPickerOpen(false)}
        onSelect={(src) => {
          setForm((current) => ({ ...current, image: src }))
          setPickerOpen(false)
        }}
      />
      <div className="admin-save-bar">
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-dark" type="submit" disabled={saveDisabled || !i18nFilled(form.name) || !i18nFilled(form.detail)}>
          {t('admin.save')}
        </button>
      </div>
      {category && (
        <div className="danger-zone">
          {productCount > 0 ? (
            <p className="muted-note">
              {t('admin.categoryHasProducts', {
                count: productCount,
                items: productCount > 1 ? t('admin.productMany') : t('admin.productOne'),
              })}
            </p>
          ) : (
            <p className="muted-note">{t('admin.categoryEmpty')}</p>
          )}
          <button
            className="btn btn-danger"
            type="button"
            disabled={productCount > 0}
            onClick={() => setConfirmOpen(true)}
          >
            {t('admin.deleteCategory')}
          </button>
        </div>
      )}
      <ConfirmDialog
        open={confirmOpen}
        title={t('admin.deleteCategoryTitle')}
        text={category ? t('admin.deleteCategoryText', { name: loc(category.name) }) : ''}
        confirmLabel={t('admin.deleteCategory')}
        onConfirm={() => {
          setConfirmOpen(false)
          onDelete(category)
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </form>
  )
}

function NoteDetail({
  order,
  note,
  products,
  settings,
  session,
  onStatus,
  onSaveItems,
  onAddNote,
  onToggle,
  onDeleteNote,
  onDeleteOrder,
}) {
  const { t, lang } = useLang()
  const [pendingDelete, setPendingDelete] = useState(false)

  return (
    <>
      <a className="admin-back" href="#/admin/notes">
        {t('admin.backNotes')}
      </a>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.notes')}</p>
          <h1>{t('admin.noteDetail')}</h1>
        </div>
        <span className={`status-pill ${note.handled ? 'status-Livrée' : 'status-Nouvelle'}`}>
          {note.handled ? t('admin.notesHandled') : t('admin.notesOpen')}
        </span>
      </div>

      <article className={`admin-panel note-card note-focus${note.handled ? ' is-handled' : ''}`}>
        <div className="note-card-top">
          <strong>{note.authorName}</strong>
          <span>{formatWhen(note.createdAt, lang)}</span>
        </div>
        <p>{note.text}</p>
        <p className="muted-note">
          {order.id} · {order.customer}
        </p>
        <div className="note-actions">
          <button className="btn btn-soft" type="button" onClick={() => onToggle(!note.handled)}>
            {note.handled ? t('admin.reopenNote') : t('admin.markNote')}
          </button>
          <button className="btn btn-danger btn-compact" type="button" onClick={() => setPendingDelete(true)}>
            {t('admin.deleteNote')}
          </button>
        </div>
      </article>

      <p className="muted-note note-order-kicker">{t('admin.relatedOrder')}</p>
      <OrderDetail
        key={order.id}
        order={order}
        products={products}
        settings={settings}
        session={session}
        hideBack
        focusNoteId={note.id}
        onStatus={onStatus}
        onSaveItems={onSaveItems}
        onAddNote={onAddNote}
        onDeleteNote={onDeleteNote}
        onDelete={onDeleteOrder}
      />

      <ConfirmDialog
        open={pendingDelete}
        title={t('admin.deleteNoteTitle')}
        text={t('admin.deleteNoteText', { id: order.id })}
        confirmLabel={t('admin.deleteNote')}
        onConfirm={() => {
          setPendingDelete(false)
          onDeleteNote(note.id)
        }}
        onCancel={() => setPendingDelete(false)}
      />
    </>
  )
}

function NotesBoard({ reload = 0, onToggle, onDelete }) {
  const { t, lang } = useLang()
  const route = useHashRoute()
  const page = pageFromParams(route.params)
  const query = route.params.get('q') || ''
  const author = paramOr(route.params, 'author')
  const handled = paramOr(route.params, 'handled')
  const [draft, setDraft] = useState(query)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const listReq = useApi('admin.notes.list', { page, query, author, handled }, [lang, reload, page, query, author, handled])
  const notes = listReq.payload?.notes || []
  useEffect(() => {
    setDraft(query)
  }, [query])
  useEffect(() => {
    const pageCount = listReq.payload?.page_count || 1
    if (listReq.payload && page > pageCount) navigate(withPage('/admin/notes', route.params, pageCount))
  }, [listReq.payload, page, route.params])

  function setFilter(patch, replace = false) {
    writeListQuery('/admin/notes', route.params, patch, { replace })
  }

  const authorOptions = useMemo(() => {
    const authors = listReq.payload?.authors || []
    return [
      { id: 'all', label: t('admin.filterAll') },
      ...authors
        .map((item) => ({ id: item.id, label: item.name || item.id }))
        .sort((left, right) => left.label.localeCompare(right.label, lang)),
    ]
  }, [listReq.payload, lang, t])

  const filtered = notes

  const canClear = author !== 'all' || handled !== 'all'
  const filterCount = [author, handled].filter((value) => value !== 'all').length
  const selectedAuthor = authorOptions.find((option) => option.id === author)
  const activeFilters = [
    author !== 'all' && { id: 'author', label: selectedAuthor?.label || author, onRemove: () => setFilter({ author: 'all' }) },
    handled !== 'all' && {
      id: 'handled',
      label: handled === 'done' ? t('admin.notesHandled') : t('admin.notesOpen'),
      onRemove: () => setFilter({ handled: 'all' }),
    },
  ].filter(Boolean)

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.follow')}</p>
          <h1>{t('admin.notes')}</h1>
        </div>
      </div>
      <p className="admin-guide">{t('admin.notesGuide')}</p>
      <AdminToolbar
        query={draft}
        onQuery={(value) => {
          setDraft(value)
          setFilter({ q: value }, true)
        }}
        placeholder={t('admin.searchNotes')}
        filterCount={filterCount}
        onOpenFilters={() => setFiltersOpen(true)}
        countLabel={listReq.loading ? t('boot.loading') : resultLabel(t, listReq.payload?.Item_count || 0)}
      />
      <ActiveFilters items={activeFilters} />
      <FilterSheet
        open={filtersOpen}
        title={t('admin.filters')}
        canClear={canClear}
        onClear={() => setFilter({ author: 'all', handled: 'all' })}
        onClose={() => setFiltersOpen(false)}
      >
        <FilterChips label={t('admin.filterAuthor')} value={author} onChange={(value) => setFilter({ author: value })} options={authorOptions} />
        <FilterChips
          label={t('admin.filterHandled')}
          value={handled}
          onChange={(value) => setFilter({ handled: value })}
          options={[
            { id: 'all', label: t('admin.filterAll') },
            { id: 'open', label: t('admin.notesOpen') },
            { id: 'done', label: t('admin.notesHandled') },
          ]}
        />
      </FilterSheet>
      {listReq.loading && <AdminListSkeleton />}
      {listReq.error && <p className="form-error">{publicErrorMessage(listReq.error, t) || t('admin.loadError')}</p>}
      {!listReq.loading && !listReq.error && notes.length === 0 && <p className="muted-note">{t('admin.noNotesYet')}</p>}
      {!listReq.loading && notes.length > 0 && filtered.length === 0 && <p className="muted-note">{t('admin.noFilterMatch')}</p>}
      <div className="note-list">
        {filtered.map((note) => (
          <article className={`admin-panel note-card${note.handled ? ' is-handled' : ''}`} key={note.id}>
            <div className="note-card-top">
              <strong>{note.authorName}</strong>
              <span>{formatWhen(note.createdAt, lang)}</span>
            </div>
            <p>{note.text}</p>
            <p className="muted-note">
              {note.orderId} · {note.customer}
            </p>
            <div className="note-actions">
              <a className="btn btn-dark order-open-btn" href={`#/admin/notes/${note.id}?commande=${note.orderId}`}>
                {t('admin.open')}
              </a>
              <button className="btn btn-soft" type="button" onClick={() => onToggle(note.orderId, note.id, !note.handled)}>
                {note.handled ? t('admin.reopenNote') : t('admin.markNote')}
              </button>
              <button className="btn btn-danger btn-compact" type="button" onClick={() => setPendingDelete(note)}>
                {t('admin.deleteNote')}
              </button>
            </div>
          </article>
        ))}
      </div>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('admin.deleteNoteTitle')}
        text={pendingDelete ? t('admin.deleteNoteText', { id: pendingDelete.orderId }) : ''}
        confirmLabel={t('admin.deleteNote')}
        onConfirm={() => {
          const note = pendingDelete
          setPendingDelete(null)
          if (note) onDelete(note.orderId, note.id)
        }}
        onCancel={() => setPendingDelete(null)}
      />
      <Pager
        page={listReq.payload?.page || page}
        pageCount={listReq.payload?.page_count || 1}
        onPage={(next) => navigate(withPage('/admin/notes', route.params, next))}
      />
    </>
  )
}

function StaffBoard({ reload = 0, onChanged, onAdd, onToggle, onDelete }) {
  const { t, lang } = useLang()
  const route = useHashRoute()
  const page = pageFromParams(route.params)
  const query = route.params.get('q') || ''
  const status = paramOr(route.params, 'status')
  const [draft, setDraft] = useState(query)
  const listReq = useApi('admin.staff.list', { page, query, status }, [lang, reload, page, query, status])
  const staff = listReq.payload?.staff || []
  useEffect(() => {
    setDraft(query)
  }, [query])
  useEffect(() => {
    const pageCount = listReq.payload?.page_count || 1
    if (listReq.payload && page > pageCount) navigate(withPage('/admin/confirmateurs', route.params, pageCount))
  }, [listReq.payload, page, route.params])
  const [form, setForm] = useState({ name: '', username: '', password: '' })
  const [error, setError] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtered = staff

  function setFilter(patch, replace = false) {
    writeListQuery('/admin/confirmateurs', route.params, patch, { replace })
  }

  async function addPerson(event) {
    event.preventDefault()
    const name = form.name.trim()
    const username = form.username.trim().toLowerCase()
    const password = form.password.trim()
    if (!name || !username || !password) {
      setError(t('admin.needStaff'))
      return
    }
    if (username === 'admin' || staff.some((person) => person.username === username)) {
      setError(t('admin.staffTaken'))
      return
    }
    const saved = await onAdd({ id: `staff-${Date.now()}`, name, username, password, active: true })
    if (!saved) {
      setError(t('admin.staffTaken'))
      return
    }
    setForm({ name: '', username: '', password: '' })
    setError('')
  }

  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="eyebrow">{t('admin.follow')}</p>
          <h1>{t('admin.confirmers')}</h1>
        </div>
      </div>
      <p className="admin-guide">{t('admin.confirmersGuide')}</p>

      <form className="admin-form" onSubmit={addPerson}>
        <label>
          {t('admin.staffName')}
          <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
        </label>
        <label>
          {t('admin.username')}
          <input
            value={form.username}
            autoComplete="off"
            onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))}
          />
        </label>
        <label>
          {t('admin.password')}
          <input
            type="password"
            value={form.password}
            autoComplete="new-password"
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-dark" type="submit">
          {t('admin.addConfirmer')}
        </button>
      </form>

      <AdminToolbar
        query={draft}
        onQuery={(value) => {
          setDraft(value)
          setFilter({ q: value }, true)
        }}
        placeholder={t('admin.searchStaff')}
        filterCount={status !== 'all' ? 1 : 0}
        onOpenFilters={() => setFiltersOpen(true)}
        countLabel={listReq.loading ? t('boot.loading') : resultLabel(t, listReq.payload?.Item_count || 0)}
      />
      <ActiveFilters
        items={
          status !== 'all'
            ? [
                {
                  id: 'status',
                  label: status === 'off' ? t('admin.staffOff') : t('admin.staffOn'),
                  onRemove: () => setFilter({ status: 'all' }),
                },
              ]
            : []
        }
      />
      <FilterSheet
        open={filtersOpen}
        title={t('admin.filters')}
        canClear={status !== 'all'}
        onClear={() => setFilter({ status: 'all' })}
        onClose={() => setFiltersOpen(false)}
      >
        <FilterChips
          label={t('admin.filterStaff')}
          value={status}
          onChange={(value) => setFilter({ status: value })}
          options={[
            { id: 'all', label: t('admin.filterAll') },
            { id: 'on', label: t('admin.staffOn') },
            { id: 'off', label: t('admin.staffOff') },
          ]}
        />
      </FilterSheet>
      {listReq.loading && <AdminListSkeleton />}
      {listReq.error && <p className="form-error">{publicErrorMessage(listReq.error, t) || t('admin.loadError')}</p>}
      {!listReq.loading && staff.length > 0 && filtered.length === 0 && <p className="muted-note">{t('admin.noFilterMatch')}</p>}
      <div className="staff-list">
        {filtered.map((person) => (
          <article className="admin-panel staff-card" key={person.id}>
            <div>
              <strong>{person.name}</strong>
              <span>{person.username}</span>
              <em>{person.active === false ? t('admin.staffOff') : t('admin.staffOn')}</em>
            </div>
            <div className="staff-actions">
              <button
                className="btn btn-soft"
                type="button"
                onClick={() => onToggle(person)}
              >
                {person.active === false ? t('admin.enableStaff') : t('admin.disableStaff')}
              </button>
              <button className="btn btn-danger" type="button" onClick={() => setPendingDelete(person)}>
                {t('admin.deleteStaff')}
              </button>
            </div>
          </article>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('admin.deleteStaffTitle')}
        text={pendingDelete ? t('admin.deleteStaffText', { name: pendingDelete.name }) : ''}
        confirmLabel={t('admin.deleteStaff')}
        onConfirm={() => {
          onDelete(pendingDelete)
          setPendingDelete(null)
        }}
        onCancel={() => setPendingDelete(null)}
      />
      <Pager
        page={listReq.payload?.page || page}
        pageCount={listReq.payload?.page_count || 1}
        onPage={(next) => navigate(withPage('/admin/confirmateurs', route.params, next))}
      />
    </>
  )
}

function SettingsForm({ settings, onSave }) {
  const { t } = useLang()
  const [form, setForm] = useState({
    hours: asI18n(settings.hours),
    heroKicker: asI18n(settings.heroKicker),
    heroTitle: asI18n(settings.heroTitle),
    heroSeason: asI18n(settings.heroSeason),
    heroText: asI18n(settings.heroText),
    shopOpen: settings.shopOpen !== false,
  })
  const [error, setError] = useState('')

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
    setError('')
  }

  return (
    <form
      className="admin-form admin-form-wide"
      onSubmit={(event) => {
        event.preventDefault()
        if (
          !i18nFilled(form.hours) ||
          !i18nFilled(form.heroKicker) ||
          !i18nFilled(form.heroTitle) ||
          !i18nFilled(form.heroSeason) ||
          !i18nFilled(form.heroText)
        ) {
          setError(t('admin.needSettings'))
          return
        }
        onSave({
          ...settings,
          hours: trimI18n(form.hours),
          heroKicker: trimI18n(form.heroKicker),
          heroTitle: trimI18n(form.heroTitle),
          heroSeason: trimI18n(form.heroSeason),
          heroText: trimI18n(form.heroText),
          shopOpen: form.shopOpen,
        })
      }}
    >
      <div>
        <p className="eyebrow">{t('admin.settingsEyebrow')}</p>
        <h1>{t('admin.settings')}</h1>
      </div>
      <p className="admin-guide">{t('admin.settingsGuide')}</p>

      <section className="settings-block">
        <FormStep n={1} title={t('admin.hoursTitle')} note={t('admin.hoursHint')} />
        <I18nFields label={t('admin.hours')} value={form.hours} onChange={(value) => update('hours', value)} />
      </section>

      <section className="settings-block">
        <FormStep n={2} title={t('admin.heroTitleBlock')} note={t('admin.heroNote')} />
        <I18nFields
          label={t('admin.kicker')}
          hint={t('admin.kickerHint')}
          value={form.heroKicker}
          onChange={(value) => update('heroKicker', value)}
        />
        <I18nFields
          label={t('admin.title')}
          hint={t('admin.titleHint')}
          value={form.heroTitle}
          onChange={(value) => update('heroTitle', value)}
        />
        <I18nFields
          label={t('admin.season')}
          hint={t('admin.seasonHint')}
          value={form.heroSeason}
          onChange={(value) => update('heroSeason', value)}
        />
        <I18nFields
          label={t('admin.description')}
          hint={t('admin.heroTextHint')}
          value={form.heroText}
          onChange={(value) => update('heroText', value)}
          multiline
        />
      </section>

      <section className="settings-block">
        <FormStep n={3} title={t('admin.availability')} note={t('admin.shopOpenHint')} />
        <Toggle checked={form.shopOpen} onChange={(value) => update('shopOpen', value)} label={t('admin.shopOpen')} />
      </section>

      <div className="admin-save-bar">
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-dark" type="submit">
          {t('admin.save')}
        </button>
      </div>
    </form>
  )
}
