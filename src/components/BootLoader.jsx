import { useRef, useState } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { useLang } from '../lib/i18n.js'

gsap.registerPlugin(useGSAP)

export default function BootLoader({ leaving, onHidden }) {
  const { t } = useLang()
  const screenRef = useRef(null)
  const [gone, setGone] = useState(false)

  useGSAP(
    () => {
      if (!leaving || !screenRef.current) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      gsap.to(screenRef.current, {
        autoAlpha: 0,
        duration: reduce ? 0 : 0.38,
        ease: 'power2.inOut',
        onComplete: () => {
          setGone(true)
          onHidden()
        },
      })
    },
    { dependencies: [leaving], scope: screenRef },
  )

  if (gone) return null

  return (
    <div ref={screenRef} className="boot-screen" role="status" aria-live="polite" aria-label={t('boot.aria')}>
      <div className="boot-mark">
        <img src="./logo.webp" alt="" />
        <p className="boot-name">Dido Shop</p>
        <p className="boot-kicker">{t('brand.tagline')}</p>
        <span className="boot-bar" aria-hidden="true">
          <span />
        </span>
        <p className="boot-label">{t('boot.loading')}</p>
      </div>
    </div>
  )
}
