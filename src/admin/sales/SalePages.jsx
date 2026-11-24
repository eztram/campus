import { useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Ellipsis, Lock, Minus, Pencil, Plus, Search, Trash, X } from 'lucide-react'
import { useCampus } from '../../account/CampusContext.jsx'
import { getCourseAcademic } from '../../api.js'
import { useOnlineStatus } from '../../hooks.js'
import { formatDateTime } from '../dates.js'
import { ADMIN_MESSAGES } from '../errors.js'
import { formatCents, parseCents } from '../money.js'
import { treasuryPermissions } from '../permissions.js'
import { AdminPage, ErrorNotice, Field, Notice, Sheet, Skeleton } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import { createSale, createTier, getSale, recordTransaction, updateSale, updateTier, voidTransaction } from './api.js'
import {
  BUYER,
  MAX_QUANTITY,
  MAX_TIERS,
  SALE_ERRORS,
  SALE_STATUS,
  SALE_VISIBILITY_OPTIONS,
  applyTierResult,
  applyTransactionResult,
  buyerStudents,
  clampQuantity,
  createSaleRecorder,
  isSaleOpen,
  lineTotal,
  saleChanges,
  saleErrorMessage,
  salePayload,
  searchBuyers,
  tierPayload,
  transactionPayload,
  unitsSoldLabel,
  validateSale,
  validateTier,
} from './model.js'

const PRICE_CHANGE_HINT = 'Los cambios de precio sólo afectan ventas futuras.'
const VOID_EXPLANATION = 'Esta acción corregirá el total recaudado y conservará el registro en el historial.'
const BACK = { back: '/administrar/tesoreria', backLabel: 'Tesorería' }
const emptyTier = () => ({ key: Math.random().toString(36).slice(2), name: '', price: '' })

function VisibilityChoice({ name, value, onChange }) {
  return (
    <fieldset className="admin-choice">
      <legend>Visibilidad</legend>
      {SALE_VISIBILITY_OPTIONS.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span><strong>{option.label}</strong><small>{option.help}</small></span>
        </label>
      ))}
    </fieldset>
  )
}

export function NewSalePage() {
  const { active, capabilities } = useCampus()
  const navigate = useNavigate()
  const online = useOnlineStatus()
  const currency = capabilities.currency
  const [form, setForm] = useState({ title: '', description: '', visibility: 'summary', tiers: [emptyTier()] })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (!treasuryPermissions(capabilities).manageSales) {
    return <AdminPage title="Nueva venta" {...BACK}><Notice role="alert">{ADMIN_MESSAGES.denied}</Notice></AdminPage>
  }

  const setTier = (index, key, value) => setForm((current) => ({
    ...current,
    tiers: current.tiers.map((tier, position) => (position === index ? { ...tier, [key]: value } : tier)),
  }))
  const addTier = () => setForm((current) => ({ ...current, tiers: [...current.tiers, emptyTier()] }))
  const removeTier = (index) => setForm((current) => ({ ...current, tiers: current.tiers.filter((_, position) => position !== index) }))

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    const nextErrors = validateSale(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    if (!online) {
      setError(SALE_ERRORS.offline)
      return
    }
    setSaving(true)
    setError('')
    try {
      const sale = await createSale(active.courseId, salePayload(form))
      navigate(`/administrar/tesoreria/ventas/${sale.id}`, { replace: true })
    } catch (caught) {
      setError(saleErrorMessage(caught))
      setSaving(false)
    }
  }

  return (
    <AdminPage title="Nueva venta" {...BACK}>
      {!online && <Notice>{SALE_ERRORS.offline}</Notice>}
      <form className="admin-form" onSubmit={submit} noValidate>
        <Field label="Título" required htmlFor="sale-title">
          <input
            id="sale-title"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="Entradas"
            autoComplete="off"
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title && <p className="admin-form-error">{errors.title}</p>}
        </Field>
        <fieldset className="admin-choice sale-tier-fields">
          <legend>Opciones</legend>
          {form.tiers.map((tier, index) => {
            const tierErrors = errors.tierErrors?.[index] ?? {}
            return (
              <div className="sale-tier-row" key={tier.key}>
                <div className="sale-tier-inputs">
                  <label className="visually-hidden" htmlFor={`tier-name-${index}`}>Nombre de la opción {index + 1}</label>
                  <input
                    id={`tier-name-${index}`}
                    value={tier.name}
                    onChange={(event) => setTier(index, 'name', event.target.value)}
                    placeholder="Nombre"
                    autoComplete="off"
                    aria-invalid={Boolean(tierErrors.name)}
                  />
                  <div className="money-input">
                    <label className="visually-hidden" htmlFor={`tier-price-${index}`}>Precio de la opción {index + 1}</label>
                    <input
                      id={`tier-price-${index}`}
                      inputMode="decimal"
                      value={tier.price}
                      onChange={(event) => setTier(index, 'price', event.target.value)}
                      placeholder="Precio"
                      aria-invalid={Boolean(tierErrors.price)}
                    />
                    <span>{currency}</span>
                  </div>
                  {form.tiers.length > 1 && (
                    <button type="button" className="icon-only-button" onClick={() => removeTier(index)} aria-label={`Quitar opción ${index + 1}`}>
                      <Trash aria-hidden="true" />
                    </button>
                  )}
                </div>
                {tierErrors.name && <p className="admin-form-error">{tierErrors.name}</p>}
                {tierErrors.price && <p className="admin-form-error">{tierErrors.price}</p>}
              </div>
            )
          })}
          {form.tiers.length < MAX_TIERS && (
            <button type="button" className="admin-text-button" onClick={addTier}><Plus aria-hidden="true" />Agregar opción</button>
          )}
          {errors.tiers && <p className="admin-form-error">{errors.tiers}</p>}
        </fieldset>
        <VisibilityChoice name="sale-visibility" value={form.visibility} onChange={(visibility) => setForm({ ...form, visibility })} />
        <Field label="Descripción" hint="Opcional" htmlFor="sale-description">
          <textarea id="sale-description" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </Field>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <button type="submit" className="admin-button admin-button-block" disabled={saving || !online}>
          {saving ? 'Creando…' : 'Crear venta'}
        </button>
      </form>
    </AdminPage>
  )
}

function SaleSummary({ sale }) {
  const { summary, currency } = sale
  return (
    <section className="collection-summary sale-summary" aria-label="Resumen de la venta">
      <span className="label">Recaudado</span>
      <p className="collection-summary-amount"><strong>{formatCents(summary.revenueCents, currency)}</strong></p>
      <p className="collection-summary-counts">
        <span><strong>{summary.unitsSold}</strong> {summary.unitsSold === 1 ? 'unidad vendida' : 'unidades vendidas'}</span>
        <span><strong>{summary.transactionsCount}</strong> {summary.transactionsCount === 1 ? 'venta registrada' : 'ventas registradas'}</span>
        {summary.voidedCount > 0 && <span><strong>{summary.voidedCount}</strong> {summary.voidedCount === 1 ? 'anulada' : 'anuladas'}</span>}
      </p>
      {summary.breakdown.length > 0 && (
        <ul className="sale-breakdown" aria-label="Desglose por opción">
          {summary.breakdown.map((item) => (
            <li key={item.tierId}>
              <span>
                {item.name} · {formatCents(item.unitAmountCents, currency)}
                <small>{unitsSoldLabel(item.unitsSold)}{item.active ? '' : ' · inactiva'}</small>
              </span>
              <strong>{formatCents(item.revenueCents, currency)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function QuantityStepper({ value, onChange, disabled }) {
  return (
    <div className="quantity-stepper">
      <button type="button" onClick={() => onChange(clampQuantity(value - 1))} disabled={disabled || value <= 1} aria-label="Restar uno">
        <Minus aria-hidden="true" />
      </button>
      <input
        id="sale-quantity"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        disabled={disabled}
        aria-label="Cantidad"
        onChange={(event) => onChange(clampQuantity(event.target.value.replace(/\D/g, '') || 1))}
        onFocus={(event) => event.target.select()}
      />
      <button type="button" onClick={() => onChange(clampQuantity(value + 1))} disabled={disabled || value >= MAX_QUANTITY} aria-label="Sumar uno">
        <Plus aria-hidden="true" />
      </button>
    </div>
  )
}

function BuyerPicker({ courseId, selected, onSelect }) {
  const [query, setQuery] = useState('')
  const request = useAdminRequest(async (signal) => buyerStudents(await getCourseAcademic(courseId, 'students', signal)), [courseId])
  const matches = useMemo(() => searchBuyers(request.data ?? [], query).slice(0, 8), [request.data, query])

  if (selected) {
    return (
      <div className="buyer-selected">
        <span>{selected.name}</span>
        <button type="button" className="admin-text-button" onClick={() => onSelect(null)}><X aria-hidden="true" />Cambiar</button>
      </div>
    )
  }
  if (request.status === 'loading') return <Skeleton lines={2} label="Cargando estudiantes" />
  if (request.status === 'error') {
    return <ErrorNotice error={request.error} message={saleErrorMessage(request.error)} onRetry={request.reload} />
  }
  return (
    <div className="buyer-picker">
      <div className="payment-search">
        <Search aria-hidden="true" />
        <input
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder="Buscar estudiante..."
          aria-label="Buscar estudiante"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {query && !matches.length && <p className="admin-muted">Nadie coincide con la búsqueda.</p>}
      {query && matches.length > 0 && (
        <ul className="buyer-options">
          {matches.map((student) => (
            <li key={student.id}>
              <button type="button" onClick={() => { onSelect(student); setQuery('') }}>{student.name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const initialEntry = (tiers, keepTierId = null) => ({
  tierId: keepTierId && tiers.some((tier) => tier.id === keepTierId && tier.active)
    ? keepTierId
    : tiers.find((tier) => tier.active)?.id ?? null,
  quantity: 1,
  buyer: BUYER.NONE,
  student: null,
  buyerName: '',
})

export function RegisterSale({ courseId, sale, onRecorded, submit = recordTransaction }) {
  const tiers = sale.tiers.filter((tier) => tier.active)
  const [entry, setEntry] = useState(() => initialEntry(tiers))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const recorder = useRef(null)
  recorder.current ||= createSaleRecorder((body) => submit(courseId, sale.id, body))
  const tier = tiers.find((item) => item.id === entry.tierId) ?? null
  const change = (patch) => {
    setEntry((current) => ({ ...current, ...patch }))
    setDone('')
  }

  if (!tiers.length) return <Notice>No hay opciones activas. Activa o agrega una opción para registrar ventas.</Notice>

  async function register(event) {
    event.preventDefault()
    if (recorder.current.busy) return
    if (!tier) {
      setError('Elige una opción.')
      return
    }
    if (entry.buyer === BUYER.STUDENT && !entry.student) {
      setError('Elige un estudiante o cambia el comprador.')
      return
    }
    if (entry.buyer === BUYER.OTHER && !entry.buyerName.trim()) {
      setError('Escribe el nombre del comprador o cambia el comprador.')
      return
    }
    setBusy(true)
    setError('')
    setDone('')
    try {
      const result = await recorder.current.record(transactionPayload({
        tierId: tier.id,
        quantity: entry.quantity,
        buyer: entry.buyer,
        studentId: entry.student?.id,
        buyerName: entry.buyerName,
      }))
      onRecorded(result)
      setDone(`Venta registrada. ${formatCents(result.transaction.total_amount_cents, sale.currency)}`)
      setEntry(initialEntry(tiers, tier.id))
    } catch (caught) {
      setError(saleErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="register-sale" onSubmit={register} noValidate aria-labelledby="register-sale-title">
      <h2 id="register-sale-title" className="label">Registrar venta</h2>
      <fieldset className="sale-tier-choice">
        <legend className="visually-hidden">Opción</legend>
        {tiers.map((item) => (
          <label key={item.id} className={item.id === entry.tierId ? 'is-selected' : ''}>
            <input
              type="radio"
              name="sale-tier"
              value={item.id}
              checked={item.id === entry.tierId}
              disabled={busy}
              onChange={() => change({ tierId: item.id })}
            />
            <span>{item.name}</span>
            <strong>{formatCents(item.unitAmountCents, sale.currency)}</strong>
          </label>
        ))}
      </fieldset>
      <div className="register-sale-row">
        <span className="label">Cantidad</span>
        <QuantityStepper value={entry.quantity} onChange={(quantity) => change({ quantity })} disabled={busy} />
      </div>
      <fieldset className="buyer-choice">
        <legend className="label">Comprador</legend>
        <div className="segmented" role="radiogroup" aria-label="Comprador">
          {[[BUYER.STUDENT, 'Estudiante'], [BUYER.OTHER, 'Otro'], [BUYER.NONE, 'Sin especificar']].map(([value, label]) => (
            <label key={value} className={entry.buyer === value ? 'active' : ''}>
              <input
                type="radio"
                name="sale-buyer"
                value={value}
                checked={entry.buyer === value}
                disabled={busy}
                onChange={() => change({ buyer: value, student: null, buyerName: '' })}
              />
              {label}
            </label>
          ))}
        </div>
        {entry.buyer === BUYER.STUDENT && (
          <BuyerPicker courseId={courseId} selected={entry.student} onSelect={(student) => change({ student })} />
        )}
        {entry.buyer === BUYER.OTHER && (
          <input
            className="buyer-name"
            value={entry.buyerName}
            maxLength={120}
            autoComplete="off"
            placeholder="Nombre del comprador"
            aria-label="Nombre del comprador"
            onChange={(event) => change({ buyerName: event.target.value })}
          />
        )}
      </fieldset>
      <p className="register-sale-total">
        <span>Total</span>
        <strong>{formatCents(lineTotal(tier, entry.quantity), sale.currency)}</strong>
      </p>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {done && <p className="register-sale-done" role="status">{done}</p>}
      <button type="submit" className="admin-button admin-button-block" disabled={busy} aria-busy={busy}>
        {busy ? 'Registrando…' : 'Registrar venta'}
      </button>
    </form>
  )
}

function TransactionRow({ transaction, currency, timeZone, canVoid, onMenu }) {
  const voided = transaction.status === 'voided'
  return (
    <li className={`sale-transaction${voided ? ' is-voided' : ''}`}>
      <div className="sale-transaction-text">
        <span className="sale-transaction-title">{transaction.quantity} × {transaction.tierName ?? 'Opción'}</span>
        <span className="sale-transaction-meta">
          {transaction.buyerLabel ?? 'Sin especificar'} · {formatDateTime(transaction.soldAt, timeZone)}
        </span>
      </div>
      <div className="sale-transaction-amount">
        <strong>{formatCents(transaction.totalAmountCents, currency)}</strong>
        {voided && <span className="sale-voided-tag">Anulada</span>}
      </div>
      {canVoid && !voided && (
        <button
          type="button"
          className="icon-only-button"
          onClick={() => onMenu(transaction)}
          aria-label={`Opciones de la venta de ${transaction.buyerLabel ?? 'comprador sin especificar'}`}
        >
          <Ellipsis aria-hidden="true" />
        </button>
      )}
    </li>
  )
}

function TransactionList({ sale, timeZone, canVoid, onMenu }) {
  const transactions = sale.transactions ?? []
  return (
    <section className="admin-section" aria-labelledby="sale-transactions-title">
      <h2 id="sale-transactions-title" className="label">Ventas registradas</h2>
      {!transactions.length && <p className="admin-muted">Todavía no hay ventas registradas.</p>}
      <ul className="sale-transactions">
        {transactions.map((transaction) => (
          <TransactionRow
            key={transaction.id}
            transaction={transaction}
            currency={sale.currency}
            timeZone={timeZone}
            canVoid={canVoid}
            onMenu={onMenu}
          />
        ))}
      </ul>
    </section>
  )
}

function VoidSheet({ transaction, currency, busy, error, onConfirm, onClose }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <Sheet title="Venta registrada" onClose={onClose}>
      <p className="sheet-person">
        {transaction.quantity} × {transaction.tierName} · {formatCents(transaction.totalAmountCents, currency)}
      </p>
      <p className="admin-muted">{transaction.buyerLabel ?? 'Sin especificar'}</p>
      {confirming
        ? (
          <>
            <p className="void-confirmation">{VOID_EXPLANATION}</p>
            {error && <p className="admin-form-error" role="alert">{error}</p>}
            <div className="sheet-actions sheet-actions-row">
              <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={onClose}>Cancelar</button>
              <button type="button" className="admin-button" disabled={busy} onClick={onConfirm}>{busy ? 'Anulando…' : 'Anular'}</button>
            </div>
          </>
        )
        : (
          <div className="sheet-actions">
            <button type="button" className="admin-button admin-button-secondary" onClick={() => setConfirming(true)}>Anular venta</button>
          </div>
        )}
    </Sheet>
  )
}

function TierList({ sale, canEdit, onEdit, onAdd }) {
  return (
    <section className="admin-section" aria-labelledby="sale-tiers-title">
      <div className="admin-section-heading">
        <h2 id="sale-tiers-title" className="label">Opciones</h2>
        {canEdit && sale.tiers.length < MAX_TIERS && (
          <button type="button" className="admin-text-button" onClick={onAdd}><Plus aria-hidden="true" />Agregar opción</button>
        )}
      </div>
      <ul className="sale-options">
        {sale.tiers.map((tier) => (
          <li key={tier.id} className={tier.active ? '' : 'is-inactive'}>
            <span>{tier.name}{!tier.active && <small>Inactiva</small>}</span>
            <strong>{formatCents(tier.unitAmountCents, sale.currency)}</strong>
            {canEdit && (
              <button type="button" className="icon-only-button" onClick={() => onEdit(tier)} aria-label={`Editar ${tier.name}`}>
                <Pencil aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function TierSheet({ tier, currency, busy, error, onSave, onClose }) {
  const [name, setName] = useState(tier?.name ?? '')
  const [price, setPrice] = useState(tier ? String(tier.unitAmountCents / 100) : '')
  const [active, setActive] = useState(tier?.active ?? true)
  const [errors, setErrors] = useState({})

  function submit(event) {
    event.preventDefault()
    const nextErrors = validateTier({ name, price })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    const cents = parseCents(price)
    if (!tier) {
      onSave(tierPayload({ name, priceCents: cents, active }))
      return
    }
    const changes = {}
    if (name.trim() !== tier.name) changes.name = name
    if (cents !== tier.unitAmountCents) changes.priceCents = cents
    if (active !== tier.active) changes.active = active
    if (!Object.keys(changes).length) {
      onClose()
      return
    }
    onSave(tierPayload(changes))
  }

  return (
    <Sheet title={tier ? 'Editar opción' : 'Nueva opción'} onClose={onClose}>
      <form className="admin-form" onSubmit={submit} noValidate>
        <Field label="Nombre" required htmlFor="tier-name">
          <input id="tier-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" aria-invalid={Boolean(errors.name)} />
          {errors.name && <p className="admin-form-error">{errors.name}</p>}
        </Field>
        <Field label="Precio" required htmlFor="tier-price" hint={tier ? PRICE_CHANGE_HINT : undefined}>
          <div className="money-input">
            <input id="tier-price" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} aria-invalid={Boolean(errors.price)} />
            <span>{currency}</span>
          </div>
          {errors.price && <p className="admin-form-error">{errors.price}</p>}
        </Field>
        <label className="admin-check">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Disponible para nuevas ventas
        </label>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="sheet-actions sheet-actions-row">
          <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={onClose}>Cancelar</button>
          <button type="submit" className="admin-button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Sheet>
  )
}

function EditSaleSheet({ sale, busy, error, onPatch, onClose }) {
  const [title, setTitle] = useState(sale.title)
  const [description, setDescription] = useState(sale.description ?? '')
  const [visibility, setVisibility] = useState(sale.visibility)
  const [titleError, setTitleError] = useState('')
  const open = isSaleOpen(sale)

  function submit(event) {
    event.preventDefault()
    if (!title.trim()) {
      setTitleError('Escribe un título.')
      return
    }
    const changes = saleChanges(sale, { title, description, visibility })
    if (!Object.keys(changes).length) {
      onClose()
      return
    }
    onPatch(changes)
  }

  return (
    <Sheet title="Editar venta" onClose={onClose}>
      {open
        ? (
          <form className="admin-form" onSubmit={submit} noValidate>
            <Field label="Título" required htmlFor="edit-sale-title">
              <input id="edit-sale-title" value={title} onChange={(event) => setTitle(event.target.value)} autoComplete="off" />
              {titleError && <p className="admin-form-error">{titleError}</p>}
            </Field>
            <Field label="Descripción" hint="Opcional" htmlFor="edit-sale-description">
              <textarea id="edit-sale-description" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
            </Field>
            <VisibilityChoice name="edit-sale-visibility" value={visibility} onChange={setVisibility} />
            <button type="submit" className="admin-button admin-button-block" disabled={busy}>Guardar cambios</button>
          </form>
        )
        : (
          <p className="admin-muted">
            {sale.status === SALE_STATUS.ARCHIVED
              ? 'Esta venta está archivada.'
              : 'Esta venta está cerrada. Reábrela para registrar ventas o hacer cambios.'}
          </p>
        )}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="sheet-actions">
        {open && (
          <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={() => onPatch({ status: SALE_STATUS.CLOSED })}>
            Cerrar venta
          </button>
        )}
        {!open && (
          <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={() => onPatch({ status: SALE_STATUS.OPEN })}>
            Reabrir venta
          </button>
        )}
        {sale.status !== SALE_STATUS.ARCHIVED && (
          <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={() => onPatch({ status: SALE_STATUS.ARCHIVED })}>
            Archivar
          </button>
        )}
      </div>
    </Sheet>
  )
}

export function SaleBody({ sale, courseId, permissions, online, timeZone, onRecorded, onMenu, onEdit, onEditTier, onAddTier }) {
  const open = isSaleOpen(sale)
  const canManage = permissions.manageSales && online
  return (
    <>
      <div className="collection-head">
        {sale.status === SALE_STATUS.CLOSED && <p className="status-banner"><Lock aria-hidden="true" />Venta cerrada</p>}
        {sale.status === SALE_STATUS.ARCHIVED && <p className="status-banner"><Lock aria-hidden="true" />Venta archivada</p>}
        {sale.visibility === 'admins' && <p className="admin-muted">Solo administradores</p>}
        {sale.description && <p className="description">{sale.description}</p>}
        {canManage && (
          <button type="button" className="admin-text-button" onClick={onEdit}><Pencil aria-hidden="true" />Editar venta</button>
        )}
      </div>
      {permissions.manageSales && !online && <Notice>{SALE_ERRORS.offline}</Notice>}
      <SaleSummary sale={sale} />
      {open && canManage && <RegisterSale key={sale.id} courseId={courseId} sale={sale} onRecorded={onRecorded} />}
      <TransactionList sale={sale} timeZone={timeZone} canVoid={open && canManage} onMenu={onMenu} />
      <TierList sale={sale} canEdit={open && canManage} onEdit={onEditTier} onAdd={onAddTier} />
    </>
  )
}

export function SalePage() {
  const { saleId } = useParams()
  const { active, capabilities } = useCampus()
  const courseId = active.courseId
  const permissions = treasuryPermissions(capabilities)
  const online = useOnlineStatus()
  const request = useAdminRequest((signal) => getSale(courseId, saleId, signal), [courseId, saleId], { enabled: permissions.viewSales })
  const [menuTransaction, setMenuTransaction] = useState(null)
  const [editing, setEditing] = useState(false)
  const [editingTier, setEditingTier] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const sale = request.data

  if (!permissions.viewSales) {
    return <AdminPage title="Venta" {...BACK}><Notice role="alert">{ADMIN_MESSAGES.denied}</Notice></AdminPage>
  }

  const closeAll = () => {
    setMenuTransaction(null)
    setEditing(false)
    setEditingTier(undefined)
    setError('')
  }

  async function run(action, apply) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      apply(await action())
      closeAll()
    } catch (caught) {
      setError(saleErrorMessage(caught))
      if (caught?.status === 409 || caught?.status === 404) request.reload({ quiet: true })
    } finally {
      setBusy(false)
    }
  }

  const confirmVoid = () => run(
    () => voidTransaction(courseId, saleId, menuTransaction.id),
    (result) => {
      request.setData((current) => applyTransactionResult(current, result))
      setAnnouncement(result.changed === false ? 'Esta venta ya estaba anulada.' : 'Venta anulada.')
    },
  )
  const patchSale = (changes) => run(
    () => updateSale(courseId, saleId, changes),
    (updated) => {
      request.setData(updated)
      setAnnouncement('Venta actualizada.')
    },
  )
  const saveTier = (body) => run(
    () => (editingTier ? updateTier(courseId, saleId, editingTier.id, body) : createTier(courseId, saleId, body)),
    (result) => {
      request.setData((current) => applyTierResult(current, result))
      setAnnouncement('Opción guardada.')
    },
  )

  const notFound = request.error?.status === 404

  return (
    <AdminPage title={sale?.title ?? 'Venta'} {...BACK} className="collection-page sale-page">
      <p className="visually-hidden" aria-live="polite">{announcement}</p>
      {request.status === 'loading' && <Skeleton lines={6} label="Cargando venta" />}
      {request.status === 'error' && (notFound
        ? <Notice role="alert">{SALE_ERRORS.unavailable}</Notice>
        : <ErrorNotice error={request.error} message={saleErrorMessage(request.error)} onRetry={request.reload} />)}
      {request.status === 'success' && sale && (
        <SaleBody
          sale={sale}
          courseId={courseId}
          permissions={permissions}
          online={online}
          timeZone={capabilities.timezone}
          onRecorded={(result) => request.setData((current) => applyTransactionResult(current, result))}
          onMenu={(transaction) => { setError(''); setMenuTransaction(transaction) }}
          onEdit={() => { setError(''); setEditing(true) }}
          onEditTier={(tier) => { setError(''); setEditingTier(tier) }}
          onAddTier={() => { setError(''); setEditingTier(null) }}
        />
      )}
      {menuTransaction && sale && (
        <VoidSheet transaction={menuTransaction} currency={sale.currency} busy={busy} error={error} onConfirm={confirmVoid} onClose={closeAll} />
      )}
      {editing && sale && <EditSaleSheet sale={sale} busy={busy} error={error} onPatch={patchSale} onClose={closeAll} />}
      {editingTier !== undefined && sale && (
        <TierSheet tier={editingTier} currency={sale.currency} busy={busy} error={error} onSave={saveTier} onClose={closeAll} />
      )}
    </AdminPage>
  )
}
