import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCampus } from '../../account/CampusContext.jsx'
import { getCourseStudents } from '../api.js'
import { ADMIN_MESSAGES, adminErrorMessage } from '../errors.js'
import { parseCents } from '../money.js'
import { PERMISSIONS, treasuryPermissions } from '../permissions.js'
import { AdminPage, ErrorNotice, Field, Notice, Skeleton } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import { createCollection } from './api.js'
import {
  REMINDER_DEFAULTS,
  VISIBILITY_OPTIONS,
  activeStudents,
  formatListNumber,
  normalizeSearch,
  parseReminderInterval,
} from './model.js'
import { ReminderFields } from './Reminders.jsx'

export function validateCollection(form) {
  const errors = {}
  if (!String(form.title ?? '').trim()) errors.title = 'Escribe un nombre.'
  if (!parseCents(form.amount)) errors.amount = 'Escribe un monto mayor que cero.'
  if (form.participants === 'some' && !form.studentIds?.length) errors.participants = 'Elige al menos un estudiante.'
  if (form.remindersEnabled && parseReminderInterval(form.reminderInterval) === null) {
    errors.reminderInterval = ADMIN_MESSAGES.reminderInterval
  }
  return errors
}

function StudentPicker({ courseId, selected, onChange }) {
  const [query, setQuery] = useState('')
  const request = useAdminRequest(async (signal) => activeStudents(await getCourseStudents(courseId, signal)), [courseId])
  const visible = useMemo(
    () => (request.data ?? []).filter((student) => normalizeSearch(student.name).includes(normalizeSearch(query))),
    [request.data, query],
  )

  if (request.status === 'loading') return <Skeleton lines={3} label="Cargando estudiantes" />
  if (request.status === 'error') return <ErrorNotice error={request.error} onRetry={request.reload} />

  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])

  return (
    <div className="student-picker">
      <input
        type="search"
        placeholder="Buscar estudiante..."
        aria-label="Buscar estudiante"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <p className="admin-muted">{selected.length} seleccionados</p>
      <ul>
        {visible.map((student) => (
          <li key={student.id}>
            <label>
              <input type="checkbox" checked={selected.includes(student.id)} onChange={() => toggle(student.id)} />
              {formatListNumber(student.listNumber)} · {student.name}
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function NewCollectionPage() {
  const { active, capabilities } = useCampus()
  const navigate = useNavigate()
  const permissions = treasuryPermissions(capabilities)
  const canPickStudents = capabilities.canAdmin(PERMISSIONS.STUDENTS_VIEW)
  const currency = capabilities.currency
  const [form, setForm] = useState({
    title: '',
    amount: '',
    participants: 'all',
    studentIds: [],
    dueDate: '',
    visibility: 'summary',
    description: '',
    remindersEnabled: REMINDER_DEFAULTS.enabled,
    reminderInterval: String(REMINDER_DEFAULTS.intervalDays),
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  if (!permissions.manageCollections) {
    return (
      <AdminPage title="Nueva hoja" back="/administrar/tesoreria" backLabel="Tesorería">
        <Notice role="alert">{ADMIN_MESSAGES.denied}</Notice>
      </AdminPage>
    )
  }

  async function submit(event) {
    event.preventDefault()
    const nextErrors = validateCollection(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    setError('')
    try {
      const created = await createCollection(active.courseId, {
        title: form.title.trim(),
        description: form.description.trim(),
        amountCents: parseCents(form.amount),
        dueDate: form.dueDate,
        visibility: form.visibility,
        studentIds: form.participants === 'some' ? form.studentIds : undefined,
        remindersEnabled: form.remindersEnabled,
        reminderIntervalDays: parseReminderInterval(form.reminderInterval) ?? REMINDER_DEFAULTS.intervalDays,
      })
      navigate(`/administrar/tesoreria/${created.id}`, { replace: true })
    } catch (caught) {
      setError(adminErrorMessage(caught))
      setSaving(false)
    }
  }

  return (
    <AdminPage title="Nueva hoja" back="/administrar/tesoreria" backLabel="Tesorería">
      <form className="admin-form" onSubmit={submit} noValidate>
        <Field label="Nombre" required htmlFor="collection-title">
          <input
            id="collection-title"
            value={form.title}
            onChange={update('title')}
            placeholder="Aguinaldo"
            autoComplete="off"
            aria-invalid={Boolean(errors.title)}
          />
          {errors.title && <p className="admin-form-error">{errors.title}</p>}
        </Field>
        <Field label="Monto por estudiante" required htmlFor="collection-amount">
          <div className="money-input">
            <input
              id="collection-amount"
              inputMode="decimal"
              value={form.amount}
              onChange={update('amount')}
              placeholder="20"
              aria-invalid={Boolean(errors.amount)}
            />
            <span>{currency}</span>
          </div>
          {errors.amount && <p className="admin-form-error">{errors.amount}</p>}
        </Field>
        <fieldset className="admin-choice">
          <legend>Participantes</legend>
          <label>
            <input type="radio" name="participants" value="all" checked={form.participants === 'all'} onChange={update('participants')} />
            Todos los estudiantes activos
          </label>
          {canPickStudents && (
            <label>
              <input type="radio" name="participants" value="some" checked={form.participants === 'some'} onChange={update('participants')} />
              Elegir estudiantes
            </label>
          )}
          {form.participants === 'some' && (
            <StudentPicker
              courseId={active.courseId}
              selected={form.studentIds}
              onChange={(studentIds) => setForm((current) => ({ ...current, studentIds }))}
            />
          )}
          {errors.participants && <p className="admin-form-error">{errors.participants}</p>}
        </fieldset>
        <Field label="Fecha límite" hint="Opcional" htmlFor="collection-due">
          <input id="collection-due" type="date" value={form.dueDate} onChange={update('dueDate')} />
        </Field>
        <fieldset className="admin-choice">
          <legend>Visibilidad</legend>
          {VISIBILITY_OPTIONS.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name="visibility"
                value={option.value}
                checked={form.visibility === option.value}
                onChange={update('visibility')}
              />
              <span><strong>{option.label}</strong><small>{option.help}</small></span>
            </label>
          ))}
        </fieldset>
        <ReminderFields
          enabled={form.remindersEnabled}
          interval={form.reminderInterval}
          error={errors.reminderInterval}
          onEnabled={(remindersEnabled) => setForm((current) => ({ ...current, remindersEnabled }))}
          onInterval={(reminderInterval) => setForm((current) => ({ ...current, reminderInterval }))}
        />
        <Field label="Descripción" hint="Opcional" htmlFor="collection-description">
          <textarea id="collection-description" rows={3} value={form.description} onChange={update('description')} />
        </Field>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <button type="submit" className="admin-button admin-button-block" disabled={saving}>
          {saving ? 'Creando…' : 'Crear hoja'}
        </button>
      </form>
    </AdminPage>
  )
}
