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
import AdminApp from './admin/AdminApp.jsx'
import { useHashRoute } from './lib/route.js'
import { createShopOrder } from './data/store.js'
import { publicErrorMessage } from './lib/api.js'
import { stampNewOrder } from './data/orderFlow.js'
import { getProduct } from './data/catalog.js'
import { useLang } from './lib/i18n.js'
import { useApi } from './lib/useApi.js'

function readLastOrder() {
  try {
    return JSON.parse(localStorage.getItem('dido-order') || sessionStorage.getItem('dido-order') || 'null')
  } catch {
    return null
  }
}

function settingsFromHome(payload) {
  if (!payload) return null
  return {
    homePrice: payload.delivery_prices?.home ?? 800,
    deskPrice: payload.delivery_prices?.desk ?? 600,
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
    return {
      title: t('title.named', { name: t(titles[page] || 'title.help') }),
      description: t(intros[page] || 'title.desc'),
    }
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
      qty: line.qty || 1,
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
  const [cartProducts, setCartProducts] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [cartPulse, setCartPulse] = useState(0)
  const [toast, setToast] = useState('')
  const [lastOrder, setLastOrder] = useState(readLastOrder)
  const toastRef = useRef(null)
  const lastShopPath = useRef('/')
  const [bootLeaving, setBootLeaving] = useState(false)
  const [booting, setBooting] = useState(true)
  const [settingsMemory, setSettingsMemory] = useState(null)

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
  const productsReq = useApi(
    'shop.products',
    { page: pageNumber, category: categoryId },
    [lang, pageNumber, categoryId],
    pagePath === '/boutique',
  )
  const categoriesReq = useApi('shop.categories', { page: pageNumber }, [lang, pageNumber], pagePath === '/categories')
  const productReq = useApi('shop.product', { id: productId }, [lang, productId], Boolean(productId))
  const settingsInMemory = settingsMemory?.lang === lang
  const settingsNeeded =
    !isAdmin &&
    !isHome &&
    (cartOpen ||
      pagePath === '/commande' ||
      pagePath.startsWith('/aide/') ||
      pagePath === '/boutique' ||
      pagePath === '/categories')
  const settingsReq = useApi('shop.settings', {}, [lang], settingsNeeded && !settingsInMemory)
  const cartIds = cart.map((line) => line.productId).join(',')
  const cartReq = useApi(
    'shop.cart',
    { productIds: cart.map((line) => line.productId) },
    [lang, cartIds],
    !isAdmin && cart.length > 0 && (cartOpen || pagePath === '/commande'),
  )

  useEffect(() => {
    const next = settingsFromHome(homeReq.payload) || settingsReq.payload?.settings
    if (!next) return
    setSettingsMemory({ lang, settings: next })
  }, [homeReq.payload, settingsReq.payload, lang])

  const rememberedSettings = settingsInMemory ? settingsMemory.settings : null
  const settings = {
    homePrice: 800,
    deskPrice: 600,
    hours: '',
    shopOpen: true,
    ...(rememberedSettings || {}),
    ...(settingsReq.payload?.settings || {}),
    ...(productReq.payload ? { shopOpen: productReq.payload.shop_open !== false } : {}),
  }

  const lookupProducts = cartReq.payload?.products || cartProducts

  useEffect(() => {
    if (cartReq.payload?.products) setCartProducts(cartReq.payload.products)
  }, [cartReq.payload])

  useEffect(() => {
    if (!cartReq.payload?.products) return
    const known = new Set(cartReq.payload.products.map((product) => product.id))
    setCart((current) => {
      const next = current.filter((line) => known.has(line.productId))
      return next.length === current.length ? current : next
    })
  }, [cartReq.payload])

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
    document.title = meta.title
    setMeta('description', meta.description)
    setMeta('robots', 'index, follow')
    setMeta('og:title', meta.title, 'property')
    setMeta('og:description', meta.description, 'property')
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
    setCart((current) => {
      const index = current.findIndex((line) => sameCombo(line, product.id, size, chosenColor))
      if (index === -1) {
        return [...current, { lineId: makeLineId(), productId: product.id, size, colorId: chosenColor, qty }]
      }
      return current.map((line, lineIndex) => (lineIndex === index ? { ...line, qty: line.qty + qty } : line))
    })
    setCartPulse((pulse) => pulse + 1)
    flash(t('toast.added', { name: loc(product.name) }))
  }

  function setLineQty(lineId, qty) {
    if (qty < 1) {
      removeLine(lineId)
      return
    }
    setCart((current) => current.map((line) => (line.lineId === lineId ? { ...line, qty } : line)))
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
      { lineId: makeLineId(), productId: product.id, size: combo.size, colorId: combo.colorId, qty: 1 },
    ])
    setCartPulse((pulse) => pulse + 1)
    flash(t('toast.dup', { name: loc(product.name) }))
  }

  async function placeOrder(order) {
    const result = await createShopOrder(order)
    if (!result.ok || !result.payload?.order) {
      flash(result.message || t('checkout.errDetails'))
      return false
    }
    const stamped = stampNewOrder(result.payload.order)
    setLastOrder(stamped)
    sessionStorage.setItem('dido-order', JSON.stringify(stamped))
    localStorage.setItem('dido-order', JSON.stringify(stamped))
    setCart([])
    setCartOpen(false)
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
    ? homeReq
    : pagePath === '/boutique'
      ? productsReq
      : pagePath === '/categories'
        ? categoriesReq
        : pagePath.startsWith('/produit/')
          ? productReq
          : pagePath.startsWith('/aide/') || pagePath === '/commande'
            ? settingsInMemory
              ? { loading: false, error: '' }
              : settingsReq
            : { loading: false, error: '' }

  if (activeReq.loading) {
    return (
      <div className="app-shell">
        <BootLoader leaving={bootLeaving} onHidden={() => setBooting(false)} />
      </div>
    )
  }

  if (activeReq.error) {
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
      products={homeReq.payload?.products?.products || []}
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
        product={productReq.payload?.product || null}
        related={productReq.payload?.related || []}
        shopOpen={settings.shopOpen !== false}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCartOpen(true)}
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
  } else if (pagePath.startsWith('/aide/')) {
    page = <Help page={pagePath.split('/')[2]} settings={settings} />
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
