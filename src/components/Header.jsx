import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { shopContact } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'
import { IconBag, IconClose, IconMenu } from './Icons.jsx'
import LangSwitch from './LangSwitch.jsx'

gsap.registerPlugin(useGSAP)

export default function Header({ cartCount, cartPulse, onOpenCart }) {
  const { t, dir } = useLang()
  const headerRef = useRef(null)
  const cartRef = useRef(null)
  const badgeRef = useRef(null)
  const overlayRef = useRef(null)
  const panelRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const dirRef = useRef(dir)
  const links = [
    { href: '#/', label: t('nav.home') },
    { href: '#/boutique', label: t('nav.shop') },
    { href: '#/boutique?categorie=nouveautes', label: t('nav.new') },
    { href: '#/aide/faq', label: t('nav.help') },
  ]

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.classList.toggle('menu-locked', menuOpen)
    return () => document.body.classList.remove('menu-locked')
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  useEffect(() => {
    const closeMenuOnRoute = () => setMenuOpen(false)
    window.addEventListener('hashchange', closeMenuOnRoute)
    return () => window.removeEventListener('hashchange', closeMenuOnRoute)
  }, [])

  useGSAP(
    () => {
      if (!cartPulse || !cartRef.current) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      gsap.fromTo(
        cartRef.current,
        { scale: 1 },
        { scale: 1.18, duration: 0.16, yoyo: true, repeat: 1, ease: 'power2.out' },
      )
      if (badgeRef.current) {
        gsap.fromTo(
          badgeRef.current,
          { scale: 0.45 },
          { scale: 1, duration: 0.34, ease: 'back.out(2.4)' },
        )
      }
    },
    { dependencies: [cartPulse], scope: headerRef },
  )

  useGSAP(
    () => {
      const overlay = overlayRef.current
      const panel = panelRef.current
      if (!overlay || !panel) return

      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const duration = reduce ? 0 : 0.38
      const rtl = dir === 'rtl'
      const closed = rtl ? '104%' : '-104%'
      const from = rtl ? 16 : -16
      const directionChanged = dirRef.current !== dir
      dirRef.current = dir

      if (directionChanged) {
        gsap.killTweensOf([overlay, panel])
        gsap.set(overlay, { autoAlpha: menuOpen ? 1 : 0, pointerEvents: menuOpen ? 'auto' : 'none' })
        gsap.set(panel, { x: menuOpen ? 0 : closed, pointerEvents: menuOpen ? 'auto' : 'none' })
        return
      }

      if (menuOpen) {
        gsap.set([overlay, panel], { pointerEvents: 'auto' })
        gsap.to(overlay, { autoAlpha: 1, duration: duration * 0.7, ease: 'power2.out' })
        gsap.to(panel, { x: 0, duration, ease: 'power3.out' })
        gsap.fromTo(
          panel.querySelectorAll('a, button'),
          { x: from, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: reduce ? 0 : 0.28, stagger: reduce ? 0 : 0.05, delay: reduce ? 0 : 0.12, ease: 'power2.out' },
        )
      } else {
        gsap.to(overlay, { autoAlpha: 0, duration: reduce ? 0 : 0.22, ease: 'power2.in' })
        gsap.to(panel, {
          x: closed,
          duration: reduce ? 0 : 0.3,
          ease: 'power2.in',
          onComplete: () => gsap.set([overlay, panel], { pointerEvents: 'none' }),
        })
      }
    },
    { dependencies: [menuOpen, dir], scope: headerRef },
  )

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header ref={headerRef} className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="topbar">
        <div className="wrap topbar-inner">
          <span>{t('top.shipping')}</span>
          <span>{t('top.cod')}</span>
          <span>{t('top.returns')}</span>
          <a href={shopContact.instagram} target="_blank" rel="noreferrer">
            {t('help.instagram')}
          </a>
        </div>
      </div>

      <div className="wrap header-main">
        <div className="header-start">
          <button
            className="icon-btn menu-btn"
            type="button"
            aria-label={menuOpen ? t('nav.menuClose') : t('nav.menuOpen')}
            aria-expanded={menuOpen}
            aria-controls="mobile-drawer"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <IconClose /> : <IconMenu />}
          </button>

          <a className="brand" href="#/" aria-label={t('brand.home')}>
            <img src="./logo.webp" alt="" />
            <span className="brand-text">
              <strong>Dido Shop</strong>
              <small>{t('brand.tagline')}</small>
            </span>
          </a>
        </div>

        <nav className="nav-desktop" aria-label={t('nav.main')}>
          {links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <LangSwitch />
          <button
            ref={cartRef}
            className="icon-btn cart-btn"
            type="button"
            aria-label={t('cart.open', { count: cartCount, s: cartCount > 1 ? 's' : '' })}
            onClick={onOpenCart}
          >
            <IconBag />
            {cartCount > 0 && (
              <span ref={badgeRef} className="cart-count">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="drawer-root">
        <button
          ref={overlayRef}
          className="drawer-overlay"
          type="button"
          tabIndex={menuOpen ? 0 : -1}
          aria-label={t('nav.menuClose')}
          onClick={closeMenu}
        />
        <nav
          ref={panelRef}
          id="mobile-drawer"
          className="drawer-panel"
          aria-label={t('nav.mobile')}
          inert={!menuOpen}
        >
          <div className="drawer-head">
            <img src="./logo.webp" alt="" />
            <div>
              <strong>Dido Shop</strong>
              <span>{t('brand.tagline')}</span>
            </div>
            <button className="icon-btn" type="button" aria-label={t('nav.menuClose')} onClick={closeMenu}>
              <IconClose />
            </button>
          </div>
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={closeMenu}>
              {link.label}
            </a>
          ))}
          <div className="drawer-lang">
            <LangSwitch />
          </div>
          <button
            className="drawer-cart-link"
            type="button"
            onClick={() => {
              closeMenu()
              onOpenCart()
            }}
          >
            {t('nav.cart')}
          </button>
        </nav>
      </div>
    </header>
  )
}
