import { useCallback, useEffect, useState } from 'react'
import { isAppleMobile, isStandalone, supportsPush } from './pwa.js'
import { isOptedOut } from './push-link.js'

export function pushStatus({ supported, appleMobile, standalone, permission, subscription }) {
  if (appleMobile && !standalone) return 'requires-install'
  if (!supported) return 'unsupported'
  if (permission === 'denied') return 'denied'
  return permission === 'granted' && subscription ? 'active' : 'inactive'
}

export function usePushStatus() {
  const initial = pushStatus({
    supported: supportsPush(),
    appleMobile: isAppleMobile(),
    standalone: isStandalone(),
    permission: typeof Notification === 'undefined' ? 'default' : Notification.permission,
    subscription: null,
  })
  const [status, setStatus] = useState(initial === 'inactive' ? 'checking' : initial)

  const refresh = useCallback(async () => {
    const supported = supportsPush()
    const appleMobile = isAppleMobile()
    const standalone = isStandalone()
    const permission = typeof Notification === 'undefined' ? 'default' : Notification.permission
    if ((appleMobile && !standalone) || !supported || permission === 'denied') {
      setStatus(pushStatus({ supported, appleMobile, standalone, permission, subscription: null }))
      return
    }
    setStatus('checking')
    try {
      const registration = await navigator.serviceWorker.getRegistration('/')
      const browserSubscription = await registration?.pushManager.getSubscription()
      // An explicitly deactivated subscription the browser could not drop is not active.
      const subscription = browserSubscription && !isOptedOut(browserSubscription) ? browserSubscription : null
      setStatus(pushStatus({ supported, appleMobile, standalone, permission, subscription }))
    } catch {
      setStatus('unsupported')
    }
  }, [])

  useEffect(() => {
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('campus:push-changed', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('campus:push-changed', refresh)
    }
  }, [refresh])

  return { status, refresh }
}
