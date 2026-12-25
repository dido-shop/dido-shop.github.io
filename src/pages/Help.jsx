import { formatPrice, shopContact } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'

export default function Help({ page, settings }) {
  const { t, loc, lang } = useLang()
  const pages = {
    livraison: {
      eyebrow: t('help.eyebrow'),
      title: t('help.shippingTitle'),
      intro: t('help.shippingIntro'),
      blocks: [
        [t('help.home'), t('help.homeText', { price: formatPrice(settings.homePrice, lang) })],
        [t('help.desk'), t('help.deskText', { price: formatPrice(settings.deskPrice, lang) })],
        [t('help.delay'), t('help.delayText')],
      ],
    },
    paiement: {
      eyebrow: t('help.eyebrow'),
      title: t('help.codTitle'),
      intro: t('help.codIntro'),
      blocks: [
        [t('help.noAccount'), t('help.noAccountText')],
        [t('help.amount'), t('help.amountText')],
        [t('help.confirm'), t('help.confirmText')],
      ],
    },
    retours: {
      eyebrow: t('help.eyebrow'),
      title: t('help.returnsTitle'),
      intro: t('help.returnsIntro'),
      blocks: [
        [t('help.exchange'), t('help.exchangeText')],
        [t('help.return'), t('help.returnText')],
        [t('help.contact'), t('help.contactText')],
      ],
    },
    faq: {
      eyebrow: t('help.eyebrow'),
      title: t('help.faqTitle'),
      intro: t('help.faqIntro'),
      blocks: [
        [t('help.faqOrder'), t('help.faqOrderText')],
        [t('help.faqPay'), t('help.faqPayText')],
        [t('help.faqSize'), t('help.faqSizeText')],
        [
          t('help.faqWilaya'),
          t('help.faqWilayaText', {
            home: formatPrice(settings.homePrice, lang),
            desk: formatPrice(settings.deskPrice, lang),
          }),
        ],
      ],
    },
    contact: {
      eyebrow: t('help.contactEyebrow'),
      title: t('help.contactTitle'),
      intro: t('help.contactIntro'),
      blocks: [
        [
          t('help.facebook'),
          <a key="facebook" href={shopContact.facebook} target="_blank" rel="noreferrer">
            {t('help.facebookOpen')}
          </a>,
        ],
        [t('help.hours'), loc(settings.hours) || t('help.hoursFallback')],
      ],
    },
  }

  const content = pages[page] || pages.faq

  return (
    <main className="page">
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">{content.eyebrow}</p>
          <h1>{content.title}</h1>
          <p>{content.intro}</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap help-grid">
          {content.blocks.map(([title, text]) => (
            <article key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
