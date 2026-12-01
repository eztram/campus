import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import LoginButton from '../account/LoginButton.jsx'
import PublicFooter from '../components/PublicFooter.jsx'
import { formatCents } from '../admin/money.js'
import { groupPayments, normalizeSummary } from '../admin/treasury/model.js'

const STATUS_LABELS = { paid: 'Pagó', partial: 'Parcial', pending: 'Pendiente', exempt: 'Exento' }

/** Read-only sheet reached through a secret link: no session, no per-student ids. */
export async function getPublicSheet(token, signal) {
  const response = await fetch(`/api/elo/public/sheets/${encodeURIComponent(token)}`, { signal, credentials: 'omit', headers: { Accept: 'application/json' } })
  if (response.status === 404) throw Object.assign(new Error('not_found'), { notFound: true })
  if (!response.ok) throw new Error('unavailable')
  const { data } = await response.json()
  return {
    title: data.title,
    description: data.description,
    courseName: data.course_name,
    currency: data.currency,
    status: data.status,
    dueAt: data.due_at,
    summary: normalizeSummary(data.summary),
    payments: data.payments.map((payment, index) => ({
      studentId: String(index),
      listNumber: payment.list_number,
      name: payment.name,
      group: payment.group,
      status: payment.status,
      expectedCents: payment.expected_amount_cents,
      paidCents: payment.paid_amount_cents,
    })),
  }
}

function PromptBanner() {
  return (
    <aside className="public-sheet-prompt" aria-label="Sobre eztram Campus">
      <h2>¿Qué es eztram Campus?</h2>
      <p>
        eztram Campus es una herramienta para organizar el curso: asignaciones, horario, calendario y los aportes del grupo.
      </p>
      <p>Si ya tienes un curso en Campus, inicia sesión con Google. Si quieres Campus para tu curso, escríbenos.</p>
      <div className="public-sheet-actions">
        <LoginButton returnTo="/">Iniciar sesión con Google</LoginButton>
        <a className="simple-button" href="mailto:support@eztram.co?subject=Quiero%20eztram%20Campus">Quiero Campus para mi curso</a>
      </div>
    </aside>
  )
}

function Row({ payment, currency }) {
  const paid = payment.status === 'paid'
  const detail = payment.status === 'partial'
    ? `${formatCents(payment.paidCents, currency)} de ${formatCents(payment.expectedCents, currency)}`
    : paid ? formatCents(payment.paidCents, currency) : ''
  return (
    <li className={`public-sheet-row public-sheet-${payment.status}`}>
      <span className="public-sheet-name">{payment.listNumber ? `${String(payment.listNumber).padStart(2, '0')} · ` : ''}{payment.name}</span>
      <span className="public-sheet-state">{STATUS_LABELS[payment.status]}{detail && ` · ${detail}`}</span>
    </li>
  )
}

export default function PublicSheetPage() {
  const { token } = useParams()
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    document.title = 'Hoja de pagos · eztram Campus'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.appendChild(robots)
    return () => robots.remove()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    getPublicSheet(token, controller.signal)
      .then((sheet) => setState({ status: 'ready', sheet }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ status: error.notFound ? 'missing' : 'error' }) })
    return () => controller.abort()
  }, [token])

  const sheet = state.sheet
  const sections = sheet ? groupPayments(sheet.payments, sheet.payments) : null

  return (
    <div className="public-sheet">
      <main className="public-sheet-main">
        <PromptBanner />
        {state.status === 'loading' && <p className="admin-muted" role="status">Cargando…</p>}
        {state.status === 'missing' && (
          <section className="public-sheet-card" role="alert">
            <h1>Esta hoja no está disponible</h1>
            <p>El enlace es incorrecto o quien lo creó dejó de compartirlo. Pídele uno nuevo.</p>
          </section>
        )}
        {state.status === 'error' && <p className="admin-form-error" role="alert">No se pudo cargar la hoja. Intenta de nuevo en un momento.</p>}
        {sheet && (
          <section className="public-sheet-card">
            <p className="public-sheet-course">{sheet.courseName}</p>
            <h1>{sheet.title}</h1>
            {sheet.description && <p>{sheet.description}</p>}
            {sheet.status !== 'open' && <p className="admin-muted">Esta hoja está cerrada.</p>}
            <p className="public-sheet-total">
              <strong>{formatCents(sheet.summary.collectedCents, sheet.currency)}</strong> de {formatCents(sheet.summary.expectedCents, sheet.currency)}
              {' · '}{sheet.summary.paid} pagaron · {sheet.summary.pending + sheet.summary.partial} pendientes
            </p>
            {sections ? sections.map((section) => (
              <section key={section.label} className="payment-group" aria-label={section.label}>
                <h2 className="payment-group-head">
                  <span>{section.label}</span>
                  <span className="payment-group-stats">{section.paid}/{section.total} pagaron · {formatCents(section.collectedCents, sheet.currency)} de {formatCents(section.expectedCents, sheet.currency)}</span>
                </h2>
                <ul className="public-sheet-list">{section.items.map((p) => <Row key={p.studentId} payment={p} currency={sheet.currency} />)}</ul>
              </section>
            )) : (
              <ul className="public-sheet-list">{sheet.payments.map((p) => <Row key={p.studentId} payment={p} currency={sheet.currency} />)}</ul>
            )}
          </section>
        )}
      </main>
      <PublicFooter />
    </div>
  )
}
