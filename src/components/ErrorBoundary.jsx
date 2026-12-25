import { Component } from 'react'
import { useLang } from '../lib/i18n.js'

function CrashScreen({ admin }) {
  const { t } = useLang()
  return (
    <main className="page">
      <section className="section">
        <div className="wrap empty-panel">
          <h1>{t('crash.title')}</h1>
          <p>{t('crash.text')}</p>
          <a className="btn btn-dark" href={admin ? '#/admin' : '#/'}>
            {t(admin ? 'admin.dashboard' : 'brand.home')}
          </a>
        </div>
      </section>
    </main>
  )
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { crashed: false }
  }

  static getDerivedStateFromError() {
    return { crashed: true }
  }

  componentDidCatch() {
    this.setState({ crashed: true })
  }

  render() {
    if (!this.state.crashed) return this.props.children
    const admin = typeof window !== 'undefined' && window.location.hash.startsWith('#/admin')
    return <CrashScreen admin={admin} />
  }
}
