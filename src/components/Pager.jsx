import { IconChevron } from './Icons.jsx'
import { useLang } from '../lib/i18n.js'

export default function Pager({ page, pageCount, onPage }) {
  const { t, lang } = useLang()
  if (!pageCount || pageCount <= 1) return null
  const rtl = lang === 'ar'
  return (
    <div className="pager">
      <button
        className="pager-btn"
        type="button"
        disabled={page <= 1}
        aria-label={t('admin.prevPage')}
        onClick={() => onPage(page - 1)}
      >
        <IconChevron direction={rtl ? 'right' : 'left'} />
      </button>
      <span className="pager-label">
        {t('admin.pageWord')} <bdi>{page}</bdi> {t('admin.pageOfWord')} <bdi>{pageCount}</bdi>
      </span>
      <button
        className="pager-btn"
        type="button"
        disabled={page >= pageCount}
        aria-label={t('admin.nextPage')}
        onClick={() => onPage(page + 1)}
      >
        <IconChevron direction={rtl ? 'left' : 'right'} />
      </button>
    </div>
  )
}
