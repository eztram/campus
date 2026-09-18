import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './styles.css'
import { registerServiceWorker } from './registerServiceWorker.js'
import { AccountProvider } from './account/AccountContext.jsx'
import { applyTheme, readTheme } from './theme.js'

applyTheme(readTheme())
registerServiceWorker()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AccountProvider>
        <App />
      </AccountProvider>
    </BrowserRouter>
  </StrictMode>,
)
