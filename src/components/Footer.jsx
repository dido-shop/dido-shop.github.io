import { shopContact } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'
import { IconFacebook } from './Icons.jsx'

export default function Footer({ settings, onOpenCart }) {
  const { t, loc } = useLang()
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <img src="./logo.webp" alt="Dido Shop" />
          <p>{t('footer.brand')}</p>
        </div>

        <div>
          <h3>{t('footer.about')}</h3>
          <p>{t('footer.aboutText')}</p>
        </div>

        <div>
          <h3>{t('footer.links')}</h3>
          <a href="#/">{t('nav.home')}</a>
          <a href="#/boutique">{t('nav.shop')}</a>
          <a href="#/boutique?categorie=nouveautes">{t('nav.new')}</a>
          <button className="footer-link" type="button" onClick={onOpenCart}>
            {t('nav.cart')}
          </button>
        </div>

        <div>
          <h3>{t('footer.help')}</h3>
          <a href="#/aide/livraison">{t('footer.shipping')}</a>
          <a href="#/aide/paiement">{t('footer.cod')}</a>
          <a href="#/aide/retours">{t('footer.returns')}</a>
          <a href="#/aide/faq">{t('footer.faq')}</a>
          <a href="#/aide/contact">{t('footer.contact')}</a>
          <a href="#/commande/suivi">{t('lookup.title')}</a>
        </div>

        <div>
          <h3>{t('footer.contact')}</h3>
          <a href={shopContact.facebook} target="_blank" rel="noreferrer">
            {t('help.facebook')}
          </a>
          {settings?.hours && <p>{loc(settings.hours)}</p>}
          <a className="footer-social" href={shopContact.facebook} target="_blank" rel="noreferrer" aria-label={t('help.facebook')}>
            <IconFacebook />
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="wrap footer-bottom-inner">
          <span>{t('footer.rights')}</span>
        </div>
      </div>
    </footer>
  )
}
