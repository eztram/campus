import { useState } from 'react'
import { BellRing } from 'lucide-react'
import { formatDateTime, formatLongDay } from '../dates.js'
import { ADMIN_MESSAGES, settingsErrorMessage } from '../errors.js'
import { Sheet } from '../ui.jsx'
import { sendRemindersNow, updateReminders } from './api.js'
import { REMINDER_RANGE, parseReminderInterval, plural, reminderRunLines } from './model.js'

export const REMINDER_COPY = Object.freeze({
  targeting: 'Campus enviará recordatorios únicamente a quienes tengan un pago pendiente o parcial.',
  excluded: 'Los pagos completados y exentos no reciben recordatorios.',
})

export function ReminderFields({ enabled, interval, error, onEnabled, onInterval, idPrefix = 'reminders' }) {
  return (
    <fieldset className="admin-choice reminder-fields">
      <legend>Recordatorios</legend>
      <label>
        <input type="checkbox" checked={enabled} onChange={(event) => onEnabled(event.target.checked)} />
        <span><strong>Recordar a quienes todavía no hayan pagado</strong></span>
      </label>
      {enabled && (
        <div className="reminder-interval">
          <label htmlFor={`${idPrefix}-interval`}>Cada</label>
          <input
            id={`${idPrefix}-interval`}
            type="number"
            inputMode="numeric"
            min={REMINDER_RANGE.min}
            max={REMINDER_RANGE.max}
            step={1}
            value={interval}
            aria-invalid={Boolean(error)}
            onChange={(event) => onInterval(event.target.value)}
          />
          <span>días</span>
        </div>
      )}
      {error && <p className="admin-form-error">{error}</p>}
      <p className="admin-field-hint">{REMINDER_COPY.targeting}</p>
    </fieldset>
  )
}

function ReminderStatus({ collection, timeZone }) {
  const { reminders, status } = collection
  if (status !== 'open') {
    return (
      <p className="admin-muted">
        Los recordatorios están pausados porque esta hoja está {status === 'archived' ? 'archivada' : 'cerrada'}.
      </p>
    )
  }
  if (!reminders.enabled) {
    return (
      <>
        <p className="reminder-state">Desactivados</p>
        <p className="admin-muted">Campus no enviará recordatorios automáticos para esta hoja.</p>
      </>
    )
  }
  return (
    <dl className="admin-definition reminder-figures">
      <div><dt>Estado</dt><dd>Activados</dd></div>
      <div><dt>Frecuencia</dt><dd>Cada {plural(reminders.intervalDays, 'día', 'días')}</dd></div>
      <div><dt>Pendientes elegibles</dt><dd>{reminders.eligibleCount}</dd></div>
      <div><dt>Último envío</dt><dd>{reminders.lastRunAt ? formatDateTime(reminders.lastRunAt, timeZone) : 'Todavía no'}</dd></div>
      <div><dt>Próximo envío</dt><dd>{reminders.nextRunAt ? formatLongDay(reminders.nextRunAt, timeZone) : 'Sin envíos pendientes'}</dd></div>
      <div><dt>Recordatorios enviados</dt><dd>{reminders.sentTotal}</dd></div>
    </dl>
  )
}

function ReminderSettingsSheet({ reminders, saving, error, onSave, onClose }) {
  const [enabled, setEnabled] = useState(reminders.enabled)
  const [interval, setInterval] = useState(String(reminders.intervalDays))
  const [fieldError, setFieldError] = useState('')

  function submit(event) {
    event.preventDefault()
    const days = parseReminderInterval(interval)
    if (enabled && days === null) {
      setFieldError(ADMIN_MESSAGES.reminderInterval)
      return
    }
    setFieldError('')
    const changes = {}
    if (enabled !== reminders.enabled) changes.enabled = enabled
    if (days !== null && days !== reminders.intervalDays) changes.intervalDays = days
    onSave(changes)
  }

  return (
    <Sheet title="Recordatorios" onClose={onClose}>
      <form className="admin-form" onSubmit={submit}>
        <ReminderFields
          idPrefix="edit-reminders"
          enabled={enabled}
          interval={interval}
          error={fieldError}
          onEnabled={setEnabled}
          onInterval={setInterval}
        />
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="sheet-actions sheet-actions-row">
          <button type="button" className="admin-button admin-button-secondary" disabled={saving} onClick={onClose}>Cancelar</button>
          <button type="submit" className="admin-button" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Sheet>
  )
}

export function RemindersPanel({
  courseId,
  collection,
  canManage,
  online,
  timeZone,
  onUpdated,
  onSent,
  api = { updateReminders, sendRemindersNow },
}) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const open = collection.status === 'open'

  async function save(changes) {
    if (!Object.keys(changes).length) {
      setEditing(false)
      return
    }
    if (!online) {
      setError(ADMIN_MESSAGES.offlineSettings)
      return
    }
    setSaving(true)
    setError('')
    try {
      onUpdated(await api.updateReminders(courseId, collection.id, changes))
      setEditing(false)
    } catch (caught) {
      setError(settingsErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  async function sendNow() {
    if (saving) return
    if (!online) {
      setError(ADMIN_MESSAGES.offlineSettings)
      setConfirming(false)
      return
    }
    setSaving(true)
    setError('')
    try {
      setResult(await api.sendRemindersNow(courseId, collection.id))
      setConfirming(false)
      onSent()
    } catch (caught) {
      setError(settingsErrorMessage(caught))
      setConfirming(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="admin-section reminders-panel" aria-labelledby="reminders-title">
      <h2 id="reminders-title" className="label">Recordatorios</h2>
      <ReminderStatus collection={collection} timeZone={timeZone} />
      {open && <p className="admin-field-hint">{REMINDER_COPY.targeting} {REMINDER_COPY.excluded}</p>}
      {result && (
        <div className="admin-notice" role="status">
          <p><strong>Recordatorios enviados</strong></p>
          {reminderRunLines(result).map((line) => <p key={line}>{line}</p>)}
        </div>
      )}
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {canManage && open && (online
        ? (
          <div className="reminder-actions">
            {collection.reminders.enabled
              ? (
                <button type="button" className="admin-button" disabled={saving} onClick={() => setConfirming(true)}>
                  <BellRing aria-hidden="true" />Recordar ahora
                </button>
              )
              : (
                <button type="button" className="admin-button" disabled={saving} onClick={() => save({ enabled: true })}>
                  {saving ? 'Activando…' : 'Activar recordatorios'}
                </button>
              )}
            <button type="button" className="admin-button admin-button-secondary" disabled={saving} onClick={() => setEditing(true)}>
              Editar configuración
            </button>
          </div>
        )
        : <p className="admin-muted">{ADMIN_MESSAGES.offlineSettings}</p>)}
      {editing && (
        <ReminderSettingsSheet
          reminders={collection.reminders}
          saving={saving}
          error={error}
          onSave={save}
          onClose={() => {
            setEditing(false)
            setError('')
          }}
        />
      )}
      {confirming && (
        <Sheet title="Recordar ahora" onClose={() => setConfirming(false)}>
          <p>Se enviará un recordatorio únicamente a las personas que todavía tengan un pago pendiente o parcial.</p>
          <div className="sheet-actions sheet-actions-row">
            <button type="button" className="admin-button admin-button-secondary" disabled={saving} onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button type="button" className="admin-button" disabled={saving} onClick={sendNow}>
              {saving ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
        </Sheet>
      )}
    </section>
  )
}
