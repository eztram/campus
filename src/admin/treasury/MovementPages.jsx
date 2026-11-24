import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Paperclip } from 'lucide-react'
import { useCampus } from '../../account/CampusContext.jsx'
import { uploadFile } from '../api.js'
import { ADMIN_MESSAGES, RECEIPT_MESSAGES, adminErrorMessage, receiptErrorMessage } from '../errors.js'
import { parseCents } from '../money.js'
import { treasuryPermissions } from '../permissions.js'
import { AdminPage, Field, Notice, todayIn } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import { RECEIPT_TYPES, createContribution, createExpense, isReceiptType, listFundSources } from './api.js'

export function validateMovement(form) {
  const errors = {}
  if (!String(form.title ?? '').trim()) errors.title = 'Escribe el concepto.'
  if (!parseCents(form.amount)) errors.amount = 'Escribe un monto mayor que cero.'
  if (!form.date) errors.date = 'Elige una fecha.'
  return errors
}

function Denied({ title }) {
  return (
    <AdminPage title={title} back="/administrar/tesoreria" backLabel="Tesorería">
      <Notice role="alert">{ADMIN_MESSAGES.denied}</Notice>
    </AdminPage>
  )
}

function MovementFields({ form, errors, update, currency }) {
  return (
    <>
      <Field label="Concepto" required htmlFor="movement-title">
        <input id="movement-title" value={form.title} onChange={update('title')} autoComplete="off" aria-invalid={Boolean(errors.title)} />
        {errors.title && <p className="admin-form-error">{errors.title}</p>}
      </Field>
      <Field label="Monto" required htmlFor="movement-amount">
        <div className="money-input">
          <input id="movement-amount" inputMode="decimal" value={form.amount} onChange={update('amount')} aria-invalid={Boolean(errors.amount)} />
          <span>{currency}</span>
        </div>
        {errors.amount && <p className="admin-form-error">{errors.amount}</p>}
      </Field>
      <Field label="Fecha" required htmlFor="movement-date">
        <input id="movement-date" type="date" value={form.date} onChange={update('date')} />
        {errors.date && <p className="admin-form-error">{errors.date}</p>}
      </Field>
    </>
  )
}

export function ContributionPage() {
  const { active, capabilities } = useCampus()
  const navigate = useNavigate()
  const [form, setForm] = useState({ title: '', amount: '', date: todayIn(capabilities.timezone), description: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  if (!treasuryPermissions(capabilities).manageTransparency) return <Denied title="Registrar aporte" />

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validateMovement(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    setError('')
    try {
      await createContribution(active.courseId, {
        name: form.title.trim(),
        amountCents: parseCents(form.amount),
        date: form.date,
        description: form.description.trim(),
      })
      navigate('/administrar/tesoreria', { replace: true })
    } catch (caught) {
      setError(adminErrorMessage(caught))
      setSaving(false)
    }
  }

  return (
    <AdminPage title="Registrar aporte" back="/administrar/tesoreria" backLabel="Tesorería">
      <p className="admin-muted">Para dinero que entra fuera de una hoja de cobro, como una donación.</p>
      <form className="admin-form" onSubmit={submit} noValidate>
        <MovementFields form={form} errors={errors} update={update} currency={capabilities.currency} />
        <Field label="Descripción" hint="Opcional" htmlFor="movement-description">
          <textarea id="movement-description" rows={3} value={form.description} onChange={update('description')} />
        </Field>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <button type="submit" className="admin-button admin-button-block" disabled={saving}>
          {saving ? 'Guardando…' : 'Registrar aporte'}
        </button>
      </form>
    </AdminPage>
  )
}

export function ExpensePage() {
  const { active, capabilities } = useCampus()
  const navigate = useNavigate()
  const canManage = treasuryPermissions(capabilities).manageTransparency
  const sources = useAdminRequest((signal) => listFundSources(active.courseId, signal), [active.courseId], { enabled: canManage })
  const [form, setForm] = useState({
    title: '',
    amount: '',
    date: todayIn(capabilities.timezone),
    sourceId: '',
    description: '',
  })
  const [receipt, setReceipt] = useState(null)
  const [receiptError, setReceiptError] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  if (!canManage) return <Denied title="Registrar gasto" />

  function pickReceipt(event) {
    const file = event.target.files?.[0] ?? null
    if (file && !isReceiptType(file)) {
      setReceipt(null)
      setReceiptError(RECEIPT_MESSAGES.type)
      event.target.value = ''
      return
    }
    setReceiptError('')
    setReceipt(file)
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validateMovement(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    setError('')
    try {
      let uploaded = null
      if (receipt) {
        try {
          uploaded = await uploadFile(active.courseId, receipt, 'expense_receipt')
        } catch (caught) {
          setError(receiptErrorMessage(caught))
          setSaving(false)
          return
        }
      }
      await createExpense(active.courseId, {
        title: form.title.trim(),
        amountCents: parseCents(form.amount),
        date: form.date,
        description: form.description.trim(),
        sourceId: form.sourceId,
        receiptUploadId: uploaded?.uploadId,
      })
      navigate('/administrar/tesoreria', { replace: true })
    } catch (caught) {
      setError(receipt ? receiptErrorMessage(caught, { fallback: adminErrorMessage(caught) }) : adminErrorMessage(caught))
      setSaving(false)
    }
  }

  return (
    <AdminPage title="Registrar gasto" back="/administrar/tesoreria" backLabel="Tesorería">
      <form className="admin-form" onSubmit={submit} noValidate>
        <MovementFields form={form} errors={errors} update={update} currency={capabilities.currency} />
        <Field label="Fuente del dinero" htmlFor="movement-source">
          <select id="movement-source" value={form.sourceId} onChange={update('sourceId')} disabled={sources.status === 'loading'}>
            <option value="">Sin fuente específica</option>
            {(sources.data ?? []).map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
          </select>
        </Field>
        <div className="admin-field">
          <span className="admin-field-label">Comprobante</span>
          <label className="file-picker">
            <Paperclip aria-hidden="true" />
            <span>{receipt ? receipt.name : 'Adjuntar foto o PDF'}</span>
            <input type="file" accept={RECEIPT_TYPES.join(',')} onChange={pickReceipt} />
          </label>
          <p className="admin-field-hint">PDF, JPG, PNG o WebP.</p>
          {receiptError && <p className="admin-form-error" role="alert">{receiptError}</p>}
          {receipt && <button type="button" className="admin-text-button" onClick={() => setReceipt(null)}>Quitar comprobante</button>}
        </div>
        <Field label="Descripción" hint="Opcional" htmlFor="movement-description">
          <textarea id="movement-description" rows={3} value={form.description} onChange={update('description')} />
        </Field>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <button type="submit" className="admin-button admin-button-block" disabled={saving}>
          {saving ? 'Guardando…' : 'Registrar gasto'}
        </button>
      </form>
    </AdminPage>
  )
}
