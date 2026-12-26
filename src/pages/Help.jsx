import { shopContact } from '../data/catalog.js'
import { useLang } from '../lib/i18n.js'
import NotFound from './NotFound.jsx'

export default function Help({ page, settings }) {
  const { t, loc } = useLang()
  const pages = {
    livraison: {
      eyebrow: t('help.eyebrow'),
      title: t('help.shippingTitle'),
      intro: t('help.shippingIntro'),
      blocks: [
        [t('help.home'), t('help.homeText')],
        [t('help.desk'), t('help.deskText')],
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
        [t('help.contact'), t('help.contactInstagram')],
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
        [t('help.faqWilaya'), t('help.faqWilayaText')],
      ],
    },
    contact: {
      eyebrow: t('help.contactEyebrow'),
      title: t('help.contactTitle'),
      intro: t('help.contactIntro'),
      blocks: [
        [
          t('help.instagram'),
          <a key="instagram" href={shopContact.instagram} target="_blank" rel="noreferrer">
            {t('help.instagramOpen')}
          </a>,
        ],
        [t('help.hours'), loc(settings.hours) || t('help.hoursFallback')],
      ],
    },
  }

  const content = pages[page]
  if (!content) return <NotFound />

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
