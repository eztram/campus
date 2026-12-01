import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Check, Circle, Contrast, Lock, Minus, Pencil, Search, X } from 'lucide-react'
import { useCampus } from '../../account/CampusContext.jsx'
import { useOnlineStatus } from '../../hooks.js'
import { formatDateTime, formatLongDay } from '../dates.js'
import { ADMIN_MESSAGES, adminErrorMessage } from '../errors.js'
import { formatCents, parseCents } from '../money.js'
import { treasuryPermissions } from '../permissions.js'
import { AdminPage, ErrorNotice, Field, Progress, Sheet, Skeleton } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import {
  addAllActiveParticipants,
  setPublicSharing,
  changeExpectedAmount,
  closeCollection,
  getCollection,
  markExempt,
  markPaid,
  markPartial,
  markPending,
  reopenCollection,
  updateCollection,
} from './api.js'
import {
  PAYMENT_FILTERS,
  PAYMENT_STATUS,
  PAYMENT_TRANSITIONS,
  VISIBILITY_OPTIONS,
  applyPaymentResult,
  collectionChanges,
  countPayments,
  filterPayments,
  groupPayments,
  formatListNumber,
  isOpen,
  partialAmountState,
} from './model.js'
import { RemindersPanel } from './Reminders.jsx'

const STATUS_ACTIONS = { paid: markPaid, pending: markPending, exempt: markExempt }
const STATUS_LABELS = { paid: 'Pagado', partial: 'Parcial', pending: 'Pendiente', exempt: 'Exento' }
const RESULT_LABELS = {
  paid: 'marcado como pagado',
  partial: 'pago parcial registrado',
  pending: 'marcado como pendiente',
  exempt: 'marcado como exento',
  amount: 'monto actualizado',
}
/** Quiet refresh after the last change settles, to pick up other admins' edits. */
const REFRESH_DELAY = 4000

export function actionLabel(status, action) {
  if (action === 'paid') return status === PAYMENT_STATUS.PARTIAL ? 'Completar pago' : 'Pagó'
  if (action === 'partial') return status === PAYMENT_STATUS.PARTIAL ? 'Actualizar pago parcial' : 'Registrar pago parcial'
  if (action === 'pending') return 'Marcar pendiente'
  return 'Exento'
}

function partialText(payment, currency) {
  return `${formatCents(payment.paidCents, currency)} de ${formatCents(payment.expectedCents, currency)} · Faltan ${formatCents(payment.remainingCents, currency)}`
}

function CollectionSummary({ collection }) {
  const { summary, currency } = collection
  return (
    <section className="collection-summary" aria-label="Recaudado">
      <span className="label">Recaudado</span>
      <p className="collection-summary-amount">
        <strong>{formatCents(summary.collectedCents, currency)}</strong>
        <span>de {formatCents(summary.expectedCents, currency)}</span>
      </p>
      <p className="collection-summary-counts">
        <span><strong>{summary.paid}</strong> pagaron</span>
        {summary.partial > 0 && <span><strong>{summary.partial}</strong> {summary.partial === 1 ? 'parcial' : 'parciales'}</span>}
        <span><strong>{summary.pending}</strong> pendientes</span>
        {summary.exempt > 0 && <span><strong>{summary.exempt}</strong> exentos</span>}
      </p>
      <div className="collection-summary-progress">
        <Progress value={summary.progress} label="Porcentaje recaudado" />
        <strong>{summary.progress}%</strong>
      </div>
    </section>
  )
}

function StatusMark({ status }) {
  if (status === PAYMENT_STATUS.PAID) return <Check aria-hidden="true" />
  if (status === PAYMENT_STATUS.EXEMPT) return <Minus aria-hidden="true" />
  if (status === PAYMENT_STATUS.PARTIAL) return <Contrast aria-hidden="true" />
  return <Circle aria-hidden="true" />
}

export function PaymentRow({ payment, currency, canInteract, busy, error, onPay, onOpen }) {
  const number = formatListNumber(payment.listNumber)
  const name = number ? `${number} · ${payment.name}` : payment.name
  const state = payment.status === PAYMENT_STATUS.PAID
    ? `Pagado · ${formatCents(payment.paidCents, currency)}`
    : payment.status === PAYMENT_STATUS.PARTIAL
      ? `Parcial · ${partialText(payment, currency)}`
      : payment.status === PAYMENT_STATUS.EXEMPT ? 'Exento' : 'Pendiente'
  const content = (
    <>
      <span className="payment-mark"><StatusMark status={payment.status} /></span>
      <span className="payment-text">
        <span className="payment-name">{name}</span>
        <span className="payment-state">{state}</span>
      </span>
    </>
  )

  return (
    <li className={`payment-row is-${payment.status}${busy ? ' is-busy' : ''}`}>
      {canInteract
        ? (
          <button
            type="button"
            className="payment-main"
            onClick={() => onOpen(payment)}
            aria-label={`${payment.name}, ${STATUS_LABELS[payment.status]}. Opciones`}
          >
            {content}
          </button>
        )
        : <div className="payment-main">{content}</div>}
      {canInteract && payment.status === PAYMENT_STATUS.PENDING && (
        <button
          type="button"
          className="pay-button"
          disabled={Boolean(busy)}
          aria-busy={Boolean(busy)}
          aria-label={`Marcar a ${payment.name} como pagado`}
          onClick={() => onPay(payment)}
        >
          {busy ? <span className="pay-spinner" aria-hidden="true" /> : null}
          {busy ? 'Guardando' : 'Pagó'}
        </button>
      )}
      {error && <p className="payment-error" role="alert">{error}</p>}
    </li>
  )
}

function PartialPaymentForm({ payment, currency, busy, onSubmit, onComplete, onCancel }) {
  const [value, setValue] = useState(payment.status === PAYMENT_STATUS.PARTIAL ? String(payment.paidCents / 100) : '')
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    const cents = parseCents(value)
    const state = partialAmountState(cents, payment.expectedCents)
    if (state === 'invalid' || (state === 'complete' && cents > payment.expectedCents)) {
      setError(ADMIN_MESSAGES.partialRange)
      return
    }
    setError('')
    if (state === 'complete') onComplete(payment)
    else onSubmit(payment, cents)
  }

  return (
    <form className="sheet-amount partial-form" onSubmit={submit}>
      <p className="label">Registrar pago</p>
      <dl className="partial-figures">
        <div><dt>Esperado</dt><dd>{formatCents(payment.expectedCents, currency)}</dd></div>
        <div><dt>Recibido hasta ahora</dt><dd>{formatCents(payment.paidCents, currency)}</dd></div>
      </dl>
      <label htmlFor="partial-total">Total recibido</label>
      <div className="money-input">
        <input
          id="partial-total"
          inputMode="decimal"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-describedby="partial-hint"
          autoFocus
        />
        <span>{currency}</span>
      </div>
      <p id="partial-hint" className="admin-field-hint">Escribe el total entregado hasta hoy, no solo lo que entrega ahora.</p>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="sheet-actions sheet-actions-row">
        <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={onCancel}>Cancelar</button>
        <button type="submit" className="admin-button" disabled={busy}>Guardar</button>
      </div>
    </form>
  )
}

export function PaymentSheet({ payment, currency, timeZone, busy, onAction, onAmount, onPartial, onClose }) {
  const [amount, setAmount] = useState('')
  const [amountError, setAmountError] = useState('')
  const [partial, setPartial] = useState(false)
  const title = payment.status === PAYMENT_STATUS.PAID
    ? 'Pago registrado'
    : payment.status === PAYMENT_STATUS.PARTIAL
      ? 'Pago parcial'
      : payment.status === PAYMENT_STATUS.EXEMPT ? 'Exento' : 'Pendiente'

  function submitAmount(event) {
    event.preventDefault()
    const cents = parseCents(amount)
    if (!cents) {
      setAmountError('Escribe un monto mayor que cero.')
      return
    }
    setAmountError('')
    onAmount(payment, cents)
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="sheet-person">{payment.name}</p>
      {payment.status === PAYMENT_STATUS.PAID && (
        <div className="sheet-payment">
          <strong>{formatCents(payment.paidCents, currency)}</strong>
          {payment.paidAt && <span>{formatDateTime(payment.paidAt, timeZone)}</span>}
        </div>
      )}
      {payment.status === PAYMENT_STATUS.PENDING && (
        <div className="sheet-payment"><span>Debe {formatCents(payment.expectedCents, currency)}</span></div>
      )}
      {payment.status === PAYMENT_STATUS.PARTIAL && (
        <div className="sheet-payment">
          <strong>{formatCents(payment.paidCents, currency)} de {formatCents(payment.expectedCents, currency)}</strong>
          <span>Faltan {formatCents(payment.remainingCents, currency)}</span>
        </div>
      )}
      {payment.status === PAYMENT_STATUS.EXEMPT && <p className="admin-muted">No cuenta dentro del monto esperado.</p>}
      {payment.lastReminderAt && (
        <p className="admin-muted">
          Último recordatorio {formatDateTime(payment.lastReminderAt, timeZone)} · Recordatorios enviados {payment.reminderCount}
        </p>
      )}
      {partial
        ? (
          <PartialPaymentForm
            payment={payment}
            currency={currency}
            busy={busy}
            onSubmit={onPartial}
            onComplete={(item) => onAction(item, 'paid')}
            onCancel={() => setPartial(false)}
          />
        )
        : (
          <div className="sheet-actions">
            {PAYMENT_TRANSITIONS[payment.status].map((action) => (
              <button
                key={action}
                type="button"
                className={action === 'paid' ? 'admin-button' : 'admin-button admin-button-secondary'}
                disabled={busy}
                onClick={() => (action === 'partial' ? setPartial(true) : onAction(payment, action))}
              >
                {actionLabel(payment.status, action)}
              </button>
            ))}
          </div>
        )}
      {payment.status === PAYMENT_STATUS.PENDING && !partial && (
        <form className="sheet-amount" onSubmit={submitAmount}>
          <label htmlFor="payment-amount">Cambiar monto esperado</label>
          <div className="money-input">
            <input
              id="payment-amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={formatCents(payment.expectedCents, currency)}
            />
            <button type="submit" className="admin-button admin-button-secondary" disabled={busy}>Guardar</button>
          </div>
          {amountError && <p className="admin-form-error">{amountError}</p>}
        </form>
      )}
    </Sheet>
  )
}

function visibleFilters(counts, current) {
  return PAYMENT_FILTERS.filter((filter) => filter.value !== PAYMENT_STATUS.PARTIAL
    || counts.partial > 0
    || current === PAYMENT_STATUS.PARTIAL)
}

function PaymentFilters({ value, counts, onChange }) {
  const filters = visibleFilters(counts, value)
  return (
    <div
      className="payment-filters"
      role="group"
      aria-label="Filtrar"
      data-count={filters.length}
      style={{ '--filter-count': filters.length }}
    >
      {filters.map((filter) => (
        <button
          key={filter.value}
          type="button"
          className={value === filter.value ? 'active' : ''}
          aria-pressed={value === filter.value}
          onClick={() => onChange(filter.value)}
        >
          {filter.label} <span>{counts[filter.value]}</span>
        </button>
      ))}
    </div>
  )
}

export function CollectionBody({
  collection,
  permissions,
  timeZone,
  query,
  filter,
  keep,
  busy,
  rowErrors,
  onQuery,
  onFilter,
  onPay,
  onOpen,
  searchRef,
  onEdit,
}) {
  const open = isOpen(collection)
  const canInteract = open && permissions.managePayments
  const visible = useMemo(
    () => filterPayments(collection.payments, { query, filter, keep }),
    [collection.payments, query, filter, keep],
  )
  const counts = useMemo(() => countPayments(collection.payments), [collection.payments])
  const sections = useMemo(() => groupPayments(visible, collection.payments), [visible, collection.payments])
  const renderRow = (payment) => (
    <PaymentRow
      key={payment.studentId}
      payment={payment}
      currency={collection.currency}
      canInteract={canInteract}
      busy={busy[payment.studentId]}
      error={rowErrors[payment.studentId]}
      onPay={onPay}
      onOpen={onOpen}
    />
  )

  return (
    <>
      <div className="collection-head">
        <p className="collection-rate">{formatCents(collection.amountPerMemberCents, collection.currency)} por estudiante</p>
        {collection.dueAt && <p className="admin-muted">Fecha límite: {formatLongDay(collection.dueAt, timeZone)}</p>}
        {!open && <p className="status-banner"><Lock aria-hidden="true" />Hoja cerrada</p>}
        {permissions.manageCollections && collection.status !== 'archived' && (
          <button type="button" className="admin-text-button" onClick={onEdit}>
            <Pencil aria-hidden="true" />Editar hoja
          </button>
        )}
      </div>
      <CollectionSummary collection={collection} />
      <div className="payment-toolbar">
        <div className="payment-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Buscar estudiante..."
            aria-label="Buscar estudiante por nombre, apellido o número"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onFocus={(event) => event.target.select()}
          />
          {query && (
            <button type="button" className="payment-search-clear" onClick={() => onQuery('')} aria-label="Borrar búsqueda">
              <X aria-hidden="true" />
            </button>
          )}
        </div>
        <PaymentFilters value={filter} counts={counts} onChange={onFilter} />
      </div>
      {!collection.payments.length && <p className="admin-muted">Esta hoja no tiene participantes.</p>}
      {collection.payments.length > 0 && !visible.length && <p className="admin-muted">Nadie coincide con la búsqueda.</p>}
      {sections ? sections.filter((section) => section.items.length || !query).map((section) => (
        <section key={section.label} className="payment-group" aria-label={section.label}>
          <h3 className="payment-group-head">
            <span>{section.label}</span>
            <span className="payment-group-stats">
              {section.paid}/{section.total} pagaron · {formatCents(section.collectedCents, collection.currency)} de {formatCents(section.expectedCents, collection.currency)}
            </span>
          </h3>
          <ul className="payment-list" aria-label={`Participantes ${section.label}`}>
            {section.items.map(renderRow)}
          </ul>
        </section>
      )) : (
        <ul className="payment-list" aria-label="Participantes">
          {visible.map(renderRow)}
        </ul>
      )}
    </>
  )
}

function EditCollectionSheet({ courseId, collection, canAddParticipants, canShare, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: collection.title,
    description: collection.description ?? '',
    dueDate: collection.dueAt ? collection.dueAt.slice(0, 10) : '',
    visibility: collection.visibility,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const open = collection.status === 'open'
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  async function run(action, { close = true } = {}) {
    setSaving(true)
    setError('')
    try {
      const result = await action()
      if (close) onSaved(result)
      return result
    } catch (caught) {
      setError(adminErrorMessage(caught))
      return null
    } finally {
      setSaving(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    if (!form.title.trim()) {
      setError('Escribe un nombre.')
      return
    }
    const changes = collectionChanges(collection, form)
    if (!Object.keys(changes).length) {
      onClose()
      return
    }
    run(() => updateCollection(courseId, collection.id, changes))
  }

  async function addParticipants() {
    const result = await run(() => addAllActiveParticipants(courseId, collection.id), { close: false })
    if (!result) return
    setNotice(result.added ? `Se agregaron ${result.added} estudiantes.` : 'No hay estudiantes nuevos para agregar.')
    if (result.added) onSaved(result.collection)
  }

  const shareUrl = collection.publicShare.path ? `${window.location.origin}${collection.publicShare.path}` : ''
  async function share(changes) {
    const result = await run(() => setPublicSharing(courseId, collection.id, changes), { close: false })
    if (!result) return
    onSaved(result, { keepOpen: true })
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setNotice('Enlace copiado.')
    } catch {
      setNotice('No se pudo copiar; selecciónalo y cópialo a mano.')
    }
  }

  return (
    <Sheet title="Editar hoja" onClose={onClose}>
      <form className="admin-form" onSubmit={submit}>
        <Field label="Nombre" required htmlFor="edit-title">
          <input id="edit-title" value={form.title} onChange={update('title')} required />
        </Field>
        <Field label="Fecha límite" htmlFor="edit-due">
          <input id="edit-due" type="date" value={form.dueDate} onChange={update('dueDate')} />
        </Field>
        <Field label="Visibilidad" htmlFor="edit-visibility">
          <select id="edit-visibility" value={form.visibility} onChange={update('visibility')}>
            {VISIBILITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </Field>
        <Field label="Descripción" htmlFor="edit-description">
          <textarea id="edit-description" rows={3} value={form.description} onChange={update('description')} />
        </Field>
        {canShare && (
          <fieldset className="public-share">
            <legend>Compartir sin iniciar sesión</legend>
            <p className="admin-muted">
              Cualquiera con el enlace verá nombres, quién pagó y los totales de esta hoja, sin iniciar sesión.
              Compártelo solo con quien corresponda; si se filtra, genera uno nuevo.
            </p>
            <label className="public-share-toggle">
              <input
                type="checkbox"
                checked={collection.publicShare.enabled}
                disabled={saving}
                onChange={(event) => share({ enabled: event.target.checked })}
              />
              <span>Enlace público activado</span>
            </label>
            {collection.publicShare.enabled && (
              <>
                <input className="public-share-url" readOnly value={shareUrl} onFocus={(event) => event.target.select()} aria-label="Enlace público" />
                <div className="sheet-actions">
                  <button type="button" className="admin-button admin-button-secondary" onClick={copyLink}>Copiar enlace</button>
                  <button type="button" className="admin-button admin-button-secondary" disabled={saving} onClick={() => share({ regenerate: true })}>
                    Generar enlace nuevo
                  </button>
                </div>
              </>
            )}
          </fieldset>
        )}
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        {notice && <p className="admin-muted" role="status">{notice}</p>}
        <div className="sheet-actions">
          <button type="submit" className="admin-button" disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</button>
          {canAddParticipants && (
            <button type="button" className="admin-button admin-button-secondary" disabled={saving} onClick={addParticipants}>
              Agregar estudiantes activos nuevos
            </button>
          )}
          <button
            type="button"
            className="admin-button admin-button-secondary"
            disabled={saving}
            onClick={() => run(() => (open ? closeCollection : reopenCollection)(courseId, collection.id))}
          >
            {open ? 'Cerrar hoja' : 'Reabrir hoja'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}

export default function CollectionPage() {
  const { collectionId } = useParams()
  const { active, capabilities } = useCampus()
  const courseId = active.courseId
  const permissions = treasuryPermissions(capabilities)
  const online = useOnlineStatus()
  const request = useAdminRequest((signal) => getCollection(courseId, collectionId, signal), [courseId, collectionId])

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [keep, setKeep] = useState(() => new Set())
  const [busy, setBusy] = useState({})
  const [rowErrors, setRowErrors] = useState({})
  const [openStudentId, setOpenStudentId] = useState(null)
  const [editing, setEditing] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const searchRef = useRef(null)
  const pending = useRef(0)
  const refreshTimer = useRef(null)

  useEffect(() => () => clearTimeout(refreshTimer.current), [])

  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimer.current)
    refreshTimer.current = setTimeout(() => {
      if (pending.current === 0) request.reload({ quiet: true })
    }, REFRESH_DELAY)
  }, [request])

  const changeQuery = (value) => {
    setQuery(value)
    setKeep(new Set())
  }
  const changeFilter = (value) => {
    setFilter(value)
    setKeep(new Set())
  }

  const mutate = useCallback(async (payment, kind, action) => {
    const id = payment.studentId
    if (busy[id]) return
    pending.current += 1
    setBusy((current) => ({ ...current, [id]: kind }))
    setRowErrors(({ [id]: _removed, ...rest }) => rest)
    try {
      const result = await action()
      request.setData((current) => applyPaymentResult(current, result))
      setKeep((current) => new Set(current).add(id))
      setAnnouncement(`${payment.name}: ${RESULT_LABELS[kind]}.`)
      setOpenStudentId(null)
      // Fast batch entry: after marking someone paid from a search, jump back to the search box.
      if (kind === 'paid' && query && searchRef.current) {
        searchRef.current.focus()
        searchRef.current.select()
      }
      scheduleRefresh()
    } catch (caught) {
      setRowErrors((current) => ({ ...current, [id]: adminErrorMessage(caught) }))
      setOpenStudentId(null)
      if (caught?.status === 409) request.reload({ quiet: true })
    } finally {
      pending.current -= 1
      setBusy(({ [id]: _removed, ...rest }) => rest)
    }
  }, [busy, request, query, scheduleRefresh])

  const setStatus = (payment, status) => mutate(payment, status, () => STATUS_ACTIONS[status](courseId, collectionId, payment.studentId))
  const setAmount = (payment, cents) => mutate(payment, 'amount', () => changeExpectedAmount(courseId, collectionId, payment.studentId, cents))
  const setPartial = (payment, cents) => mutate(payment, 'partial', () => markPartial(courseId, collectionId, payment.studentId, cents))

  const collection = request.data
  const selected = collection?.payments.find((payment) => payment.studentId === openStudentId) ?? null

  return (
    <AdminPage
      title={collection?.title ?? 'Hoja de cobro'}
      back="/administrar/tesoreria"
      backLabel="Tesorería"
      className="collection-page"
    >
      <p className="visually-hidden" aria-live="polite">{announcement}</p>
      {request.status === 'loading' && <Skeleton lines={6} label="Cargando hoja" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={request.reload} />}
      {request.status === 'success' && collection && (
        <CollectionBody
          collection={collection}
          permissions={permissions}
          timeZone={capabilities.timezone}
          query={query}
          filter={filter}
          keep={keep}
          busy={busy}
          rowErrors={rowErrors}
          onQuery={changeQuery}
          onFilter={changeFilter}
          onPay={(payment) => setStatus(payment, 'paid')}
          onOpen={(payment) => setOpenStudentId(payment.studentId)}
          searchRef={searchRef}
          onEdit={() => setEditing(true)}
        />
      )}
      {request.status === 'success' && collection && (
        <RemindersPanel
          courseId={courseId}
          collection={collection}
          canManage={permissions.manageCollections}
          online={online}
          timeZone={capabilities.timezone}
          onUpdated={(updated) => request.setData(updated)}
          onSent={() => request.reload({ quiet: true })}
        />
      )}
      {selected && isOpen(collection) && permissions.managePayments && (
        <PaymentSheet
          payment={selected}
          currency={collection.currency}
          timeZone={capabilities.timezone}
          busy={Boolean(busy[selected.studentId])}
          onAction={setStatus}
          onAmount={setAmount}
          onPartial={setPartial}
          onClose={() => setOpenStudentId(null)}
        />
      )}
      {editing && collection && (
        <EditCollectionSheet
          courseId={courseId}
          collection={collection}
          canAddParticipants={permissions.manageCollections}
          canShare={permissions.manageCollections && capabilities.featureEnabled('public_sheets')}
          onClose={() => setEditing(false)}
          onSaved={(updated, { keepOpen = false } = {}) => {
            if (!keepOpen) setEditing(false)
            request.setData(updated)
          }}
        />
      )}
    </AdminPage>
  )
}
