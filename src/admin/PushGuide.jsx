import { useState } from 'react'
import { useLang } from '../lib/i18n.js'
import {
  dismissGuide,
  isIos,
  isStandalone,
  notificationPermission,
  pushSupported,
  subscribeStaffPush,
} from './push.js'

export default function PushGuide({ onClose }) {
  const { t } = useLang()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const permission = notificationPermission()
  const iosNeedsHome = isIos() && !isStandalone()

  async function enable() {
    setBusy(true)
    setStatus('')
    const result = await subscribeStaffPush()
    setBusy(false)
    if (result.ok) {
      onClose()
      return
    }
    if (result.reason === 'denied') setStatus(t('admin.pushDenied'))
    else if (result.reason === 'ios-home') setStatus(t('admin.pushIosNeedHome'))
    else if (result.reason === 'unsupported') setStatus(t('admin.pushUnsupported'))
    else setStatus(t('admin.pushFailed'))
  }

  function later() {
    dismissGuide()
    onClose()
  }

  return (
    <div className="push-guide" role="dialog" aria-modal="true" aria-labelledby="push-guide-title">
      <div className="push-guide-card">
        <p className="eyebrow">{t('admin.pushEyebrow')}</p>
        <h2 id="push-guide-title">{t('admin.pushTitle')}</h2>
        <p>{t('admin.pushIntro')}</p>
        <ol className="push-guide-steps">
          {iosNeedsHome && <li>{t('admin.pushStepIos')}</li>}
          <li>{t('admin.pushStepAllow')}</li>
          <li>{t('admin.pushStepKeep')}</li>
        </ol>
        {permission === 'denied' && <p className="form-error">{t('admin.pushDenied')}</p>}
        {!pushSupported() && <p className="form-error">{t('admin.pushUnsupported')}</p>}
        {status && <p className="form-error">{status}</p>}
        <div className="push-guide-actions">
          <button className="btn btn-dark" type="button" onClick={enable} disabled={busy || permission === 'denied' || !pushSupported()}>
            {busy ? t('admin.pushWorking') : t('admin.pushEnable')}
          </button>
          <button className="btn btn-soft" type="button" onClick={later}>
            {t('admin.pushLater')}
          </button>
        </div>
      </div>
    </div>
  )
}
