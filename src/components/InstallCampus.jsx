import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { isAppleMobile, isStandalone } from '../pwa.js'

export default function InstallCampus({ compact = false, label = 'Instalar Campus' }) {
  const [installPrompt, setInstallPrompt] = useState(null)
  const [showInstructions, setShowInstructions] = useState(false)
  const [standalone, setStandalone] = useState(() => isStandalone())
  const appleMobile = isAppleMobile()

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)')
    const updateStandalone = () => setStandalone(isStandalone())
    const capturePrompt = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
    }
    const installed = () => {
      setStandalone(true)
      setInstallPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', capturePrompt)
    window.addEventListener('appinstalled', installed)
    displayMode.addEventListener?.('change', updateStandalone)
    return () => {
      window.removeEventListener('beforeinstallprompt', capturePrompt)
      window.removeEventListener('appinstalled', installed)
      displayMode.removeEventListener?.('change', updateStandalone)
    }
  }, [])

  if (standalone || (!installPrompt && !appleMobile)) return null

  async function install() {
    if (installPrompt) {
      await installPrompt.prompt()
      await installPrompt.userChoice
      setInstallPrompt(null)
      return
    }
    setShowInstructions((current) => !current)
  }

  return (
    <div className={compact ? 'install-control compact' : 'install-control'}>
      <button type="button" className="simple-button icon-button" onClick={install}><Download aria-hidden="true" />{label}</button>
      {showInstructions && appleMobile && (
        <p>Para instalar Campus:<br />Compartir → Añadir a pantalla de inicio</p>
      )}
    </div>
  )
}
