import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, X } from 'lucide-react'
import { adminErrorMessage } from './errors.js'
import { DEFAULT_TIMEZONE } from './permissions.js'

export function useAdminTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} — eztram Campus` : 'eztram Campus'
  }, [title])
}

export function AdminPage({
  title,
  eyebrow,
  back = '/administrar',
  backLabel = 'Administración',
  actions,
  children,
  className = '',
}) {
  useAdminTitle(title)
  return (
    <section className={`admin-page ${className}`.trim()} aria-labelledby="admin-page-title">
      {back && (
        <Link className="admin-crumb" to={back}>
          <ChevronLeft aria-hidden="true" />{backLabel}
        </Link>
      )}
      <div className="admin-page-heading">
        <div>
          {eyebrow && <p className="label">{eyebrow}</p>}
          <h1 id="admin-page-title">{title}</h1>
        </div>
        {actions && <div className="admin-page-actions">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

export function Notice({ children, tone = 'neutral', role = 'status' }) {
  return <p className={`admin-notice admin-notice-${tone}`} role={role}>{children}</p>
}

export function ErrorNotice({ error, onRetry, message }) {
  const canRetry = onRetry && error?.status !== 403 && error?.status !== 401
  return (
    <div className="admin-notice admin-notice-error" role="alert">
      <p>{message ?? adminErrorMessage(error)}</p>
      {canRetry && <button type="button" className="admin-text-button" onClick={() => onRetry()}>Reintentar</button>}
    </div>
  )
}

export function Skeleton({ lines = 3, label = 'Cargando' }) {
  return (
    <div className="admin-skeleton" role="status" aria-label={label}>
      {Array.from({ length: lines }, (_, index) => <span key={index} />)}
    </div>
  )
}

export function Progress({ value, label }) {
  const clamped = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0
  return (
    <div
      className="admin-progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label}
    >
      <span style={{ width: `${clamped}%` }} />
    </div>
  )
}

const FOCUSABLE = 'button:not([disabled]), input, select, textarea, a[href]'

/** Bottom sheet on mobile, dialog on desktop. Traps focus and closes on Escape. */
export function Sheet({ title, onClose, children }) {
  const titleId = useId()
  const panelRef = useRef(null)

  useEffect(() => {
    const previous = document.activeElement
    panelRef.current?.querySelector('button:not([disabled]), input, select, textarea')?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key !== 'Tab' || !panelRef.current) return
      const items = [...panelRef.current.querySelectorAll(FOCUSABLE)]
      if (!items.length) return
      const first = items[0]
      const last = items.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [onClose])

  return (
    <div className="sheet-layer">
      <button type="button" className="sheet-backdrop" aria-label="Cerrar" tabIndex={-1} onClick={onClose} />
      <div className="sheet-panel" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={panelRef}>
        <div className="sheet-heading">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Cerrar">
            <X aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, hint, required, children, htmlFor }) {
  return (
    <div className="admin-field">
      <label htmlFor={htmlFor}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && <p className="admin-field-hint">{hint}</p>}
    </div>
  )
}

export function FieldError({ children }) {
  return children ? <p className="admin-form-error">{children}</p> : null
}

/** Today's date as YYYY-MM-DD in the course timezone. */
export function todayIn(timeZone = DEFAULT_TIMEZONE, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}
