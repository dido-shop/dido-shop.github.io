import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import BootLoader from './components/BootLoader.jsx'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import CartDrawer from './components/CartDrawer.jsx'
import Home from './pages/Home.jsx'
import Boutique from './pages/Boutique.jsx'
import Categories from './pages/Categories.jsx'
import Product from './pages/Product.jsx'
import Checkout from './pages/Checkout.jsx'
import OrderResult from './pages/OrderResult.jsx'
import Help from './pages/Help.jsx'
import NotFound from './pages/NotFound.jsx'
import OrderLookup from './pages/OrderLookup.jsx'
import AdminApp from './admin/AdminApp.jsx'
import { ShopPageSkeleton } from './components/Skeleton.jsx'
import { useHashRoute } from './lib/route.js'
import { createShopOrder } from './data/store.js'
import { callApi, publicErrorMessage } from './lib/api.js'
import { stampNewOrder } from './data/orderFlow.js'
import { getProduct } from './data/catalog.js'
import { useLang } from './lib/i18n.js'
import { useApi } from './lib/useApi.js'
import { MAX_LINE_QTY } from './data/orderGuard.js'

const CART_LANG_KEY = 'dido-cart-lang'
const SETTINGS_KEY = 'dido-settings'

function orderErrorMessage(message, t) {
  const keys = {
    'Too many requests': 'checkout.errRate',
    'Please wait before placing another order': 'checkout.errCooldown',
    'Too many open orders': 'checkout.errOpenOrders',
    'Invalid customer name': 'checkout.errName',
    'Note is too long': 'checkout.errNote',
    'Quantity is too high': 'checkout.errQty',
    'Consent is required': 'checkout.errConsent',
    'Order could not be accepted': 'checkout.errRejected',
  }
  if (keys[message]) return t(keys[message])
  return publicErrorMessage(message, t) || t('checkout.errDetails')
}

function readLastOrder() {
  try {
    return JSON.parse(localStorage.getItem('dido-order') || sessionStorage.getItem('dido-order') || 'null')
  } catch {
    return null
  }
}

function readCartLang() {
  try {
    const value = localStorage.getItem(CART_LANG_KEY)
    return value === 'fr' || value === 'en' || value === 'ar' ? value : ''
  } catch {
    return ''
  }
}

function writeCartLang(lang) {
  localStorage.setItem(CART_LANG_KEY, lang)
}

function readStoredSettings() {
  try {
    const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null')
    if (!value || typeof value !== 'object' || !value.settings) return null
    return value
  } catch {
    return null
  }
}

function snapshotProduct(product) {
  if (!product?.id) return null
  return {
    id: product.id,
    name: product.name,
    blurb: product.blurb,
    price: product.price,
    flags: product.flags,
    available: product.available,
    category: product.category,
    mainColorId: product.mainColorId,
    packageCoeff: product.packageCoeff,
    sizes: Array.isArray(product.sizes) ? product.sizes : [],
    colors: Array.isArray(product.colors)
      ? product.colors.map((color) => ({
          id: color.id,
          name: color.name,
          hex: color.hex,
          image: color.image,
          focus: color.focus,
        }))
      : [],
  }
}

function settingsFromHome(payload) {
  if (!payload) return null
  return {
    hours: payload.hours || '',
    heroKicker: payload.hero_section?.kicker || '',
    heroTitle: payload.hero_section?.title || '',
    heroSeason: payload.hero_section?.season || '',
    heroText: payload.hero_section?.text || '',
    shopOpen: payload.shop_open !== false,
  }
}

function setMeta(name, content, attr = 'name') {
  let node = document.querySelector(`meta[${attr}="${name}"]`)
  if (!node) {
    node = document.createElement('meta')
    node.setAttribute(attr, name)
    document.head.appendChild(node)
  }
  node.setAttribute('content', content)
}

function pageMeta(path, params, products, categories, t, loc) {
  if (path.startsWith('/produit/')) {
    const product = getProduct(products, path.split('/')[2])
    if (product) {
      const name = loc(product.name)
      const blurb = loc(product.blurb) || loc(product.description) || ''
      return {
        title: t('title.named', { name }),
        description: t('desc.product', { name, blurb }).replace(/\s+/g, ' ').trim(),
      }
    }
    return { title: t('title.product'), description: t('title.desc') }
  }
  if (path === '/commande') return { title: t('title.checkout'), description: t('desc.checkout') }
  if (path === '/panier') return { title: t('title.checkout'), description: t('desc.cart') }
  if (path === '/commande/confirmation') return { title: t('title.confirm'), description: t('desc.confirm') }
  if (path === '/commande/suivi') return { title: t('title.named', { name: t('lookup.title') }), description: t('lookup.intro') }
  if (path === '/boutique') {
    const categoryId = params.get('categorie')
    const category = (categories || []).find((item) => item.id === categoryId)
    const name = category ? loc(category.name) : ''
    return {
      title: name ? t('title.named', { name }) : t('title.shop'),
      description: category ? loc(category.detail) || t('desc.shop') : t('desc.shop'),
    }
  }
  if (path === '/categories') return { title: t('title.cats'), description: t('desc.cats') }
  if (path.startsWith('/aide/')) {
    const page = path.split('/')[2]
    const titles = {
      livraison: 'help.shippingTitle',
      paiement: 'help.codTitle',
      retours: 'help.returnsTitle',
      faq: 'help.faqTitle',
      contact: 'help.contactTitle',
    }
    const intros = {
      livraison: 'help.shippingIntro',
      paiement: 'help.codIntro',
      retours: 'help.returnsIntro',
      faq: 'help.faqIntro',
      contact: 'help.contactIntro',
    }
    if (!titles[page]) return { title: t('missing.title'), description: t('missing.text') }
    return {
      title: t('title.named', { name: t(titles[page]) }),
      description: t(intros[page]),
    }
  }
  if (path !== '/' && path !== '') {
    return { title: t('missing.title'), description: t('missing.text') }
  }
  return { title: t('title.home'), description: t('title.desc') }
}

gsap.registerPlugin(useGSAP)

function makeLineId() {
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function readCart() {
  try {
    const cart = JSON.parse(localStorage.getItem('dido-cart') || '[]')
    return cart.map((line) => ({
      lineId: line.lineId || makeLineId(),
      productId: line.productId,
      size: line.size || 'M',
      colorId: line.colorId || '',
      qty: Math.min(MAX_LINE_QTY, Math.max(1, Number(line.qty) || 1)),
      product: snapshotProduct(line.product),
    }))
  } catch {
    return []
  }
}

function sameCombo(line, productId, size, colorId) {
  return line.productId === productId && line.size === size && line.colorId === colorId
}

function nextFreeCombo(product, cart, skipLineId) {
  for (const color of product.colors || []) {
    for (const size of product.sizes || []) {
      const taken = cart.some(
        (line) => line.lineId !== skipLineId && sameCombo(line, product.id, size, color.id),
      )
      if (!taken) return { size, colorId: color.id }
    }
  }
  return null
}

export default function App() {
  const { t, loc, lang } = useLang()
  const route = useHashRoute()
  const [cart, setCart] = useState(readCart)
  const [cartLang, setCartLang] = useState(readCartLang)
  const [cartOpen, setCartOpen] = useState(false)
  const [cartPulse, setCartPulse] = useState(0)
  const [toast, setToast] = useState('')
  const [lastOrder, setLastOrder] = useState(readLastOrder)
  const toastRef = useRef(null)
  const lastShopPath = useRef('/')
  const [bootLeaving, setBootLeaving] = useState(false)
  const [booting, setBooting] = useState(true)
  const [settingsMemory, setSettingsMemory] = useState(() => {
    const stored = readStoredSettings()
    return stored?.lang && stored.settings ? stored : null
  })

  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.qty, 0), [cart])

  useEffect(() => {
    localStorage.setItem('dido-cart', JSON.stringify(cart))
  }, [cart])

  const pagePath = route.path === '/panier' ? lastShopPath.current.split('?')[0] : route.path
  const pageParams =
    route.path === '/panier'
      ? new URLSearchParams(lastShopPath.current.split('?')[1] || '')
      : route.params
  const pageNumber = Math.max(1, Number(pageParams.get('page') || 1) || 1)
  const categoryId = pageParams.get('categorie') || ''
  const productId = pagePath.startsWith('/produit/') ? pagePath.split('/')[2] : ''
  const isAdmin = route.path.startsWith('/admin')
  const isHome = pagePath === '/' || pagePath === ''

  const homeReq = useApi('shop.home', {}, [lang], isHome && !isAdmin)
  const featuredReq = useApi('shop.products', { page: 1 }, [lang], isHome && !isAdmin)
  const shopQuery = pageParams.get('q') || ''
  const shopSort = pageParams.get('tri') || ''
  const productsReq = useApi(
    'shop.products',
    { page: pageNumber, category: categoryId, query: shopQuery, sort: shopSort },
    [lang, pageNumber, categoryId, shopQuery, shopSort],
    pagePath === '/boutique',
  )
  const categoriesReq = useApi('shop.categories', { page: pageNumber }, [lang, pageNumber], pagePath === '/categories')
  const productReq = useApi('shop.product', { id: productId }, [lang, productId], Boolean(productId))
  const settingsInMemory = settingsMemory?.lang === lang
  const settingsLangChanged = Boolean(settingsMemory?.lang && settingsMemory.lang !== lang)
  const settingsNeeded =
    !isAdmin &&
    !isHome &&
    (pagePath.startsWith('/aide/') ||
      pagePath === '/boutique' ||
      pagePath === '/categories' ||
      ((cartOpen || pagePath === '/commande' || Boolean(productId)) && settingsLangChanged))
  const settingsReq = useApi('shop.settings', {}, [lang], settingsNeeded && !settingsInMemory)

  useEffect(() => {
    const next = settingsFromHome(homeReq.payload) || settingsReq.payload?.settings
    if (!next) return
    const stored = { lang, settings: next }
    setSettingsMemory(stored)
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(stored))
  }, [homeReq.payload, settingsReq.payload, lang])

  const rememberedSettings = settingsMemory?.settings || null
  const settings = {
    hours: '',
    shopOpen: true,
    ...(rememberedSettings || {}),
    ...(settingsInMemory ? settingsMemory.settings : {}),
    ...(settingsReq.payload?.settings || {}),
    ...(productReq.payload ? { shopOpen: productReq.payload.shop_open !== false } : {}),
  }

  const pageProducts = useMemo(() => {
    const listed = [
      ...(homeReq.payload?.products?.products || []),
      ...(productsReq.payload?.products || []),
      ...(productReq.payload?.product ? [productReq.payload.product] : []),
      ...(productReq.payload?.related || []),
    ]
    return listed
  }, [homeReq.payload, productsReq.payload, productReq.payload])

  useEffect(() => {
    if (!pageProducts.length) return
    const byId = new Map(pageProducts.map((product) => [product.id, snapshotProduct(product)]))
    setCart((current) => {
      let changed = false
      const next = current.map((line) => {
        if (line.product || !byId.get(line.productId)) return line
        changed = true
        return { ...line, product: byId.get(line.productId) }
      })
      return changed ? next : current
    })
  }, [pageProducts])

  const lookupProducts = useMemo(() => {
    const products = []
    const seen = new Set()
    cart.forEach((line) => {
      if (!line.product || seen.has(line.product.id)) return
      seen.add(line.product.id)
      products.push(line.product)
    })
    return products
  }, [cart])

  useEffect(() => {
    if (isAdmin) return undefined
    if (cart.length === 0) {
      writeCartLang(lang)
      setCartLang(lang)
      return undefined
    }
    const previousLang = cartLang || readCartLang()
    if (!previousLang) {
      writeCartLang(lang)
      setCartLang(lang)
      return undefined
    }
    if (previousLang === lang) return undefined

    let cancelled = false
    const productIds = [...new Set(cart.map((line) => line.productId).filter(Boolean))]
    callApi('shop.cart', { productIds, lang }).then((result) => {
      if (cancelled || !result.ok) return
      const products = Array.isArray(result.payload?.products) ? result.payload.products : []
      const byId = new Map(products.map((product) => [product.id, snapshotProduct(product)]))
      setCart((current) =>
        current
          .filter((line) => byId.has(line.productId))
          .map((line) => ({ ...line, product: byId.get(line.productId) })),
      )
      writeCartLang(lang)
      setCartLang(lang)
    })
    return () => {
      cancelled = true
    }
  }, [lang, isAdmin, cart.length, cartLang])

  useEffect(() => {
    document.getElementById('boot-splash')?.remove()
    if (window.location.hash.startsWith('#/admin')) {
      setBooting(false)
      return undefined
    }
    document.body.classList.add('boot-locked')
    const timer = window.setTimeout(() => setBootLeaving(true), 1000)
    return () => {
      window.clearTimeout(timer)
      document.body.classList.remove('boot-locked')
    }
  }, [])

  useEffect(() => {
    if (!booting) document.body.classList.remove('boot-locked')
  }, [booting])

  useEffect(() => {
    if (route.path === '/panier') {
      setCartOpen(true)
    } else {
      setCartOpen(false)
      if (!route.path.startsWith('/admin')) {
        const query = route.params.toString()
        lastShopPath.current = query ? `${route.path}?${query}` : route.path
      }
    }
  }, [route.path, route.params])

  useEffect(() => {
    if (route.path.startsWith('/admin')) {
      document.title = t('title.admin')
      setMeta('description', t('title.admin'))
      setMeta('robots', 'noindex, nofollow')
      setMeta('og:title', t('title.admin'), 'property')
      setMeta('og:description', t('title.admin'), 'property')
      return
    }

    const metaPath = route.path === '/panier' ? '/panier' : route.path
    const metaParams = route.path === '/panier' ? new URLSearchParams() : route.params
    const metaProducts = productReq.payload?.product ? [productReq.payload.product] : productsReq.payload?.products || homeReq.payload?.products?.products || []
    const metaCategories = categoriesReq.payload?.categories || homeReq.payload?.categories?.categories || []
    const meta = pageMeta(metaPath, metaParams, metaProducts, metaCategories, t, loc)
    const productImage = productReq.payload?.product?.colors?.[0]?.image || ''
    document.title = meta.title
    setMeta('description', meta.description)
    setMeta('robots', 'index, follow')
    setMeta('og:title', meta.title, 'property')
    setMeta('og:description', meta.description, 'property')
    setMeta('og:image', productImage || 'https://dido-shop.github.io/collection-banner.webp', 'property')
    setMeta('og:url', `https://dido-shop.github.io/${route.path === '/' ? '' : `#${route.path}`}`, 'property')
  }, [route, t, loc, lang, productReq.payload, productsReq.payload, categoriesReq.payload, homeReq.payload])

  function flash(message) {
    setToast(message)
    window.clearTimeout(flash.timer)
    flash.timer = window.setTimeout(() => setToast(''), 2800)
  }

  function handleAddToCart(product, size = 'M', qty = 1, colorId) {
    if (settings.shopOpen === false) {
      flash(t('toast.closed'))
      return
    }
    if (product.available === false) {
      flash(t('toast.unavailable'))
      return
    }
    const chosenColor = colorId || product.colors?.[0]?.id || ''
    const snapshot = snapshotProduct(product)
    writeCartLang(lang)
    setCartLang(lang)
    setCart((current) => {
      const index = current.findIndex((line) => sameCombo(line, product.id, size, chosenColor))
      if (index === -1) {
        return [...current, { lineId: makeLineId(), productId: product.id, size, colorId: chosenColor, qty: Math.min(MAX_LINE_QTY, qty), product: snapshot }]
      }
      return current.map((line, lineIndex) =>
        lineIndex === index ? { ...line, qty: Math.min(MAX_LINE_QTY, line.qty + qty), product: snapshot || line.product } : line,
      )
    })
    setCartPulse((pulse) => pulse + 1)
    flash(t('toast.added', { name: loc(product.name) }))
  }

  function setLineQty(lineId, qty) {
    if (qty < 1) {
      removeLine(lineId)
      return
    }
    setCart((current) => current.map((line) => (line.lineId === lineId ? { ...line, qty: Math.min(MAX_LINE_QTY, qty) } : line)))
  }

  function removeLine(lineId) {
    setCart((current) => current.filter((line) => line.lineId !== lineId))
  }

  function removeProduct(productId) {
    setCart((current) => current.filter((line) => line.productId !== productId))
  }

  function updateLineVariant(lineId, { size, colorId }) {
    setCart((current) => {
      const line = current.find((item) => item.lineId === lineId)
      if (!line) return current
      const nextSize = size || line.size
      const nextColor = colorId || line.colorId
      const clash = current.find(
        (item) => item.lineId !== lineId && sameCombo(item, line.productId, nextSize, nextColor),
      )
      if (clash) {
        return current
          .filter((item) => item.lineId !== lineId)
          .map((item) => (item.lineId === clash.lineId ? { ...item, qty: item.qty + line.qty } : item))
      }
      return current.map((item) =>
        item.lineId === lineId ? { ...item, size: nextSize, colorId: nextColor } : item,
      )
    })
  }

  function duplicateLine(lineId) {
    const line = cart.find((item) => item.lineId === lineId)
    const product = line ? getProduct(lookupProducts, line.productId) : null
    if (!line || !product) return
    const combo = nextFreeCombo(product, cart, null)
    if (!combo) {
      flash(t('toast.noCombo'))
      return
    }
    setCart((current) => [
      ...current,
      { lineId: makeLineId(), productId: product.id, size: combo.size, colorId: combo.colorId, qty: 1, product: snapshotProduct(product) },
    ])
    setCartPulse((pulse) => pulse + 1)
    flash(t('toast.dup', { name: loc(product.name) }))
  }

  async function placeOrder(order, options = {}) {
    const result = await createShopOrder(order)
    const saved = result.payload || {}
    const savedOrder = saved.order || {}
    const id = saved.id || savedOrder.id
    if (!result.ok || !id) {
      flash(orderErrorMessage(result.message, t))
      return false
    }
    const confirmedItems = Array.isArray(saved.items) ? saved.items : savedOrder.items
    const stamped = stampNewOrder({
      ...order,
      id,
      status: saved.status || savedOrder.status || 'Nouvelle',
      subtotal: saved.subtotal ?? savedOrder.subtotal ?? order.subtotal,
      packages: saved.packages ?? savedOrder.packages ?? order.packages,
      deliveryPrice: order.deliveryPrice,
      total: order.total,
      items: (order.items || []).map((item, index) => {
        const confirmed = confirmedItems?.[index]
        if (!confirmed || confirmed.price == null) return item
        return { ...item, price: confirmed.price, image: item.image || confirmed.image }
      }),
    })
    setLastOrder(stamped)
    sessionStorage.setItem('dido-order', JSON.stringify(stamped))
    localStorage.setItem('dido-order', JSON.stringify(stamped))
    if (options.clearCart !== false) {
      setCart([])
      setCartOpen(false)
    }
    return true
  }

  useGSAP(
    () => {
      if (!toast || !toastRef.current) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.fromTo(
        toastRef.current,
        { y: -10, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.28, ease: 'power2.out' },
      )
    },
    { dependencies: [toast] },
  )

  if (route.path.startsWith('/admin')) {
    return <AdminApp path={route.path} />
  }

  const activeReq = isHome
    ? { loading: homeReq.loading || featuredReq.loading, error: homeReq.error }
    : pagePath === '/boutique'
      ? productsReq
      : pagePath === '/categories'
        ? categoriesReq
        : pagePath.startsWith('/produit/')
          ? productReq
          : pagePath.startsWith('/aide/')
            ? settingsInMemory
              ? { loading: false, error: '' }
              : settingsReq
            : { loading: false, error: '' }

  if (activeReq.loading) {
    return (
      <div className="app-shell">
        {booting && <BootLoader leaving={bootLeaving} onHidden={() => setBooting(false)} />}
        <Header cartCount={cartCount} cartPulse={cartPulse} onOpenCart={() => setCartOpen(true)} />
        <ShopPageSkeleton title={!isHome} />
        <Footer settings={settings} onOpenCart={() => setCartOpen(true)} />
        <CartDrawer
          open={cartOpen}
          cart={cart}
          products={lookupProducts}
          settings={settings}
          onClose={() => setCartOpen(false)}
          onSetLineQty={setLineQty}
          onRemove={removeLine}
          onUpdateVariant={updateLineVariant}
        />
      </div>
    )
  }

  if (activeReq.error && !pagePath.startsWith('/produit/')) {
    return (
      <div className="app-shell">
        <Header cartCount={cartCount} cartPulse={cartPulse} onOpenCart={() => setCartOpen(true)} />
        <main className="page">
          <section className="section">
            <div className="wrap empty-panel">
              <h1>{publicErrorMessage(activeReq.error, t)}</h1>
            </div>
          </section>
        </main>
        <Footer settings={settings} onOpenCart={() => setCartOpen(true)} />
      </div>
    )
  }

  const cardProps = {
    cart,
    shopOpen: settings.shopOpen !== false,
    onAddToCart: handleAddToCart,
    onSetLineQty: setLineQty,
    onRemoveProduct: removeProduct,
    onOpenCart: () => setCartOpen(true),
  }

  let page = (
    <Home
      categories={homeReq.payload?.categories?.categories || []}
      products={featuredReq.payload?.products || homeReq.payload?.products?.products || []}
      settings={settings}
      availableCount={homeReq.payload?.products?.Item_count || 0}
      categoryCount={homeReq.payload?.categories?.Item_count || 0}
      {...cardProps}
    />
  )
  if (pagePath === '/boutique') {
    page = (
      <Boutique
        categoryId={categoryId}
        categories={productsReq.payload?.categories || []}
        page={productsReq.payload?.page || pageNumber}
        pageCount={productsReq.payload?.page_count || 1}
        products={productsReq.payload?.products || []}
        query={shopQuery}
        sort={shopSort}
        {...cardProps}
      />
    )
  } else if (pagePath === '/categories') {
    page = (
      <Categories
        categories={categoriesReq.payload?.categories || []}
        page={categoriesReq.payload?.page || pageNumber}
        pageCount={categoriesReq.payload?.page_count || 1}
      />
    )
  } else if (pagePath.startsWith('/produit/')) {
    page = (
      <Product
        key={pagePath.split('/')[2]}
        productId={pagePath.split('/')[2]}
        product={productReq.payload?.product?.id === pagePath.split('/')[2] ? productReq.payload.product : null}
        related={productReq.payload?.product?.id === pagePath.split('/')[2] ? productReq.payload?.related || [] : []}
        loading={productReq.loading}
        shopOpen={settings.shopOpen !== false}
        settings={settings}
        intentColor={pageParams.get('couleur') || ''}
        intentSize={pageParams.get('taille') || ''}
        openOrder={pageParams.get('commander') === '1'}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCartOpen(true)}
        onPlaceOrder={(order) => placeOrder(order, { clearCart: false })}
        {...cardProps}
      />
    )
  } else if (pagePath === '/commande') {
    page = (
      <Checkout
        cart={cart}
        products={lookupProducts}
        settings={settings}
        onPlaceOrder={placeOrder}
        onSetLineQty={setLineQty}
        onRemove={removeLine}
        onUpdateVariant={updateLineVariant}
        onDuplicate={duplicateLine}
      />
    )
  } else if (pagePath === '/commande/confirmation') {
    page = <OrderResult order={lastOrder} />
  } else if (pagePath === '/commande/suivi') {
    page = <OrderLookup />
  } else if (pagePath.startsWith('/aide/')) {
    page = <Help page={pagePath.split('/')[2]} settings={settings} />
  } else if (pagePath !== '/' && pagePath !== '') {
    page = <NotFound />
  }

  return (
    <div className="app-shell">
      {booting && <BootLoader leaving={bootLeaving} onHidden={() => setBooting(false)} />}
      {settings.shopOpen === false && (
        <p className="shop-closed">{t('shopClosed.banner')}</p>
      )}
      <Header cartCount={cartCount} cartPulse={cartPulse} onOpenCart={() => setCartOpen(true)} />
      {page}
      <Footer settings={settings} onOpenCart={() => setCartOpen(true)} />
      <CartDrawer
        open={cartOpen}
        cart={cart}
        products={lookupProducts}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onSetLineQty={setLineQty}
        onRemove={removeLine}
        onUpdateVariant={updateLineVariant}
      />
      {toast && (
        <div ref={toastRef} className="toast" role="status">
          <span className="toast-check" aria-hidden="true">
            ✓
          </span>
          {toast}
        </div>
      )}
    </div>
  )
}
