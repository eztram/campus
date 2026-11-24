import { useEffect } from 'react'
import { useAccount } from '../account/AccountContext.jsx'
import { useCampus } from '../account/CampusContext.jsx'
import { linkPushToAccount } from '../push-link.js'

/** Keeps this device's push subscription linked to the signed-in account. Renders nothing. */
export default function PushLinker() {
  const account = useAccount()
  const { status } = useCampus()
  const userId = account.user?.id ?? null
  const ready = account.status === 'authenticated' && status === 'ready' && Boolean(userId)

  useEffect(() => {
    if (!ready) return undefined
    linkPushToAccount({ userId })
    const relink = () => linkPushToAccount({ userId, force: true })
    window.addEventListener('campus:push-changed', relink)
    return () => window.removeEventListener('campus:push-changed', relink)
  }, [ready, userId])

  return null
}
