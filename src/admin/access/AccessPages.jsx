import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronRight, Lock, Plus, Search, X } from 'lucide-react'
import { useAccount } from '../../account/AccountContext.jsx'
import { useCampus } from '../../account/CampusContext.jsx'
import { useOnlineStatus } from '../../hooks.js'
import { ADMIN_MESSAGES, accessErrorMessage } from '../errors.js'
import { PERMISSIONS } from '../permissions.js'
import { AdminPage, ErrorNotice, Field, Notice, Sheet, Skeleton } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import { createGrant, listGrants, listPermissionCatalog, listRoles, revokeGrant, updateGrant } from './api.js'
import {
  GRANT_FILTERS,
  GRANT_STATUS_LABELS,
  countGrants,
  filterGrants,
  grantChanges,
  grantPayload,
  grantTypeLabel,
  grantsForCourse,
  groupPermissions,
  isOwnGrant,
  isValidEmail,
  permissionLabel,
  sortRoles,
} from './model.js'

const LIST = { back: '/administrar/acceso', backLabel: 'Acceso' }
const NOT_HERE = 'Este acceso no está disponible en este curso.'

/** Roles and permissions always come from the backend catalogs; nothing is hardcoded. */
function useAccessData(version = 0) {
  const { active } = useCampus()
  const scope = { organizationId: active.organization.id, courseId: active.courseId }
  return useAdminRequest(async (signal) => {
    const [roles, permissions, grants] = await Promise.all([
      listRoles(scope, signal),
      listPermissionCatalog(scope, signal),
      listGrants({ organizationId: active.organization.id }, signal),
    ])
    return { roles: sortRoles(roles), permissions, grants: grantsForCourse(grants, active) }
  }, [active.courseId, version])
}

function useCanManageAccess() {
  return useCampus().capabilities.canAdmin(PERMISSIONS.ACCESS_MANAGE)
}

function GrantRow({ grant }) {
  return (
    <li>
      <Link className="grant-row" to={`/administrar/acceso/${grant.id}`}>
        <span className="grant-row-text">
          <strong>{grant.email}</strong>
          <span>{grantTypeLabel(grant)}{grant.scopeType === 'organization' ? ' · Organización' : ''}</span>
        </span>
        <span className={`grant-status is-${grant.status}`}>{GRANT_STATUS_LABELS[grant.status] ?? grant.status}</span>
        <ChevronRight aria-hidden="true" />
      </Link>
    </li>
  )
}

export function GrantList({ grants, courseName, filter, query, onFilter, onQuery, canManage, online, onNew }) {
  const counts = countGrants(grants)
  const visible = filterGrants(grants, { filter, query })
  return (
    <>
      <p className="admin-subtitle">
        {courseName} · {counts.active} {counts.active === 1 ? 'activo' : 'activos'} · {counts.pending} {counts.pending === 1 ? 'pendiente' : 'pendientes'}
      </p>
      {canManage && (
        <button type="button" className="admin-button admin-button-block grant-new" disabled={!online} onClick={onNew}>
          <Plus aria-hidden="true" />Dar acceso
        </button>
      )}
      {canManage && !online && <p className="admin-muted">{ADMIN_MESSAGES.offlineSettings}</p>}
      <div className="assignment-toolbar">
        <div className="payment-search">
          <Search aria-hidden="true" />
          <input type="search" placeholder="Buscar por correo..." aria-label="Buscar por correo" value={query} onChange={(event) => onQuery(event.target.value)} />
          {query && (
            <button type="button" className="payment-search-clear" onClick={() => onQuery('')} aria-label="Borrar búsqueda">
              <X aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="payment-filters" role="group" aria-label="Filtrar">
          {GRANT_FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={filter === option.value ? 'active' : ''}
              aria-pressed={filter === option.value}
              onClick={() => onFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {!visible.length && <p className="admin-muted">No hay accesos que coincidan.</p>}
      <ul className="grant-list">{visible.map((grant) => <GrantRow key={grant.id} grant={grant} />)}</ul>
    </>
  )
}

export function AccessListPage() {
  const { active } = useCampus()
  const canManage = useCanManageAccess()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const request = useAccessData()
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')

  return (
    <AdminPage title="Acceso" className="access-page">
      {!canManage && <p className="admin-muted">Solo lectura.</p>}
      {request.status === 'loading' && <Skeleton lines={5} label="Cargando accesos" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={request.reload} />}
      {request.status === 'success' && (
        <GrantList
          grants={request.data.grants}
          courseName={active.course.name}
          filter={filter}
          query={query}
          onFilter={setFilter}
          onQuery={setQuery}
          canManage={canManage}
          online={online}
          onNew={() => navigate('/administrar/acceso/nuevo')}
        />
      )}
      <p className="admin-dash-link">Organizaciones, planes y configuración de plataforma siguen en Dash.</p>
    </AdminPage>
  )
}

export function PermissionGroups({ keys, catalog }) {
  const groups = groupPermissions(keys, catalog)
  if (!groups.length) return <p className="admin-muted">Sin permisos.</p>
  return (
    <div className="permission-groups">
      {groups.map((group) => (
        <div key={group.group} className="permission-group">
          <h3>{group.label}</h3>
          <ul>
            {group.keys.map((key) => <li key={key}><Check aria-hidden="true" />{permissionLabel(key, catalog)}</li>)}
          </ul>
        </div>
      ))}
    </div>
  )
}

function RevokeSheet({ grant, busy, error, onCancel, onConfirm }) {
  return (
    <Sheet title="Revocar acceso" onClose={onCancel}>
      <p className="sheet-person">{grant.email}</p>
      <p>Esta persona dejará de tener estas herramientas administrativas.</p>
      <p className="admin-muted">Si también pertenece al curso como estudiante, seguirá teniendo su acceso normal de estudiante.</p>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="sheet-actions sheet-actions-row">
        <button type="button" className="admin-button admin-button-secondary" disabled={busy} onClick={onCancel}>Cancelar</button>
        <button type="button" className="admin-button" disabled={busy} onClick={onConfirm}>{busy ? 'Revocando…' : 'Revocar acceso'}</button>
      </div>
    </Sheet>
  )
}

export function GrantDetail({ grant, catalog, courseName, own, canManage, online, onEdit, onRevoke }) {
  const editable = canManage && online && !own && grant.status !== 'revoked'
  return (
    <>
      {own && <Notice>Este es tu propio acceso.</Notice>}
      {grant.status === 'pending' && (
        <Notice>Acceso pendiente. Se activará cuando esta persona inicie sesión con esa cuenta de Google.</Notice>
      )}
      <dl className="admin-definition">
        <div><dt>Correo</dt><dd>{grant.email}</dd></div>
        <div><dt>Estado</dt><dd>{GRANT_STATUS_LABELS[grant.status] ?? grant.status}</dd></div>
        <div><dt>Ámbito</dt><dd>{grant.scopeType === 'organization' ? 'Organización' : courseName}</dd></div>
        <div><dt>Tipo de acceso</dt><dd>{grantTypeLabel(grant)}</dd></div>
      </dl>
      <section className="admin-section" aria-labelledby="effective-title">
        <h2 id="effective-title" className="label">Permisos efectivos</h2>
        <PermissionGroups keys={grant.effectivePermissions} catalog={catalog} />
      </section>
      {editable && (
        <div className="assignment-form-actions">
          <button type="button" className="admin-button admin-button-secondary" onClick={onEdit}>Editar acceso</button>
          <button type="button" className="admin-button admin-button-secondary" onClick={onRevoke}>Revocar acceso</button>
        </div>
      )}
      {canManage && !online && !own && <p className="admin-muted">{ADMIN_MESSAGES.offlineSettings}</p>}
    </>
  )
}

export function GrantPage() {
  const { grantId } = useParams()
  const { active } = useCampus()
  const account = useAccount()
  const canManage = useCanManageAccess()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const [version, setVersion] = useState(0)
  const request = useAccessData(version)
  const [revoking, setRevoking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const grant = request.status === 'success' ? request.data.grants.find((item) => item.id === grantId) : null

  async function confirmRevoke() {
    setBusy(true)
    setError('')
    try {
      await revokeGrant(grant.id)
      setRevoking(false)
      setVersion((value) => value + 1)
    } catch (caught) {
      setError(accessErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminPage title="Acceso" eyebrow={grant?.email} {...LIST}>
      {request.status === 'loading' && <Skeleton lines={5} label="Cargando acceso" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={request.reload} />}
      {request.status === 'success' && !grant && <Notice role="alert">{NOT_HERE}</Notice>}
      {grant && (
        <GrantDetail
          grant={grant}
          catalog={request.data.permissions}
          courseName={active.course.name}
          own={isOwnGrant(grant, account.user?.email)}
          canManage={canManage}
          online={online}
          onEdit={() => navigate(`/administrar/acceso/${grant.id}/editar`)}
          onRevoke={() => setRevoking(true)}
        />
      )}
      {revoking && grant && (
        <RevokeSheet grant={grant} busy={busy} error={error} onCancel={() => { setRevoking(false); setError('') }} onConfirm={confirmRevoke} />
      )}
    </AdminPage>
  )
}

function PresetChoice({ roles, value, onChange }) {
  return (
    <fieldset className="admin-choice">
      <legend>Tipo de acceso</legend>
      {roles.map((role) => (
        <label key={role.id} className={role.delegable === false ? 'is-disabled' : ''}>
          <input
            type="radio"
            name="preset"
            value={role.id}
            checked={value === role.id}
            disabled={role.delegable === false}
            onChange={() => onChange(role.id)}
          />
          <span>
            <strong>{role.label}</strong>
            {role.delegable === false && <small><Lock aria-hidden="true" /> No puedes conceder este nivel de acceso.</small>}
          </span>
        </label>
      ))}
      <label>
        <input type="radio" name="preset" value="custom" checked={value === 'custom'} onChange={() => onChange('custom')} />
        <span><strong>Personalizado</strong><small>Elige permisos concretos.</small></span>
      </label>
    </fieldset>
  )
}

function CustomPermissions({ catalog, selected, onToggle }) {
  const groups = groupPermissions(catalog.map((item) => item.key), catalog)
  return (
    <div className="permission-groups custom-permissions">
      {groups.map((group) => (
        <fieldset key={group.group} className="permission-group">
          <legend>{group.label}</legend>
          {group.keys.map((key) => {
            const locked = catalog.find((item) => item.key === key)?.delegable === false
            return (
              <label key={key} className={locked ? 'is-disabled' : ''}>
                <input type="checkbox" checked={selected.includes(key)} disabled={locked} onChange={() => onToggle(key)} />
                <span>{permissionLabel(key, catalog)}{locked && <small> · No delegable</small>}</span>
              </label>
            )
          })}
        </fieldset>
      ))}
    </div>
  )
}

export function GrantForm({ mode, data, grant, courseName, onSubmit, onCancel }) {
  const [email, setEmail] = useState('')
  const initialPreset = grant ? grant.roleId ?? 'custom' : data.roles.find((role) => role.delegable !== false)?.id ?? 'custom'
  const [preset, setPreset] = useState(initialPreset)
  const [selected, setSelected] = useState(grant ? grant.permissions : [])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const toggle = (key) => setSelected((list) => (list.includes(key) ? list.filter((item) => item !== key) : [...list, key]))

  async function submit(event) {
    event.preventDefault()
    if (mode === 'create' && !isValidEmail(email)) {
      setError(ADMIN_MESSAGES.invalidEmail)
      return
    }
    if (preset === 'custom' && !selected.length) {
      setError('Elige al menos un permiso.')
      return
    }
    setSaving(true)
    setError('')
    const message = await onSubmit({
      email,
      roleId: preset === 'custom' ? null : preset,
      permissions: preset === 'custom' ? selected : [],
    })
    if (message) {
      setError(message)
      setSaving(false)
    }
  }

  return (
    <form className="admin-form" onSubmit={submit} noValidate>
      {mode === 'create'
        ? (
          <Field label="Correo electrónico" required htmlFor="grant-email">
            <input
              id="grant-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="persona@gmail.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
        )
        : <dl className="admin-definition"><div><dt>Correo</dt><dd>{grant.email}</dd></div></dl>}
      <PresetChoice roles={data.roles} value={preset} onChange={setPreset} />
      {preset === 'custom' && <CustomPermissions catalog={data.permissions} selected={selected} onToggle={toggle} />}
      <dl className="admin-definition">
        <div><dt>Ámbito</dt><dd>{grant?.scopeType === 'organization' ? 'Organización' : courseName}</dd></div>
      </dl>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="assignment-form-actions">
        <button type="submit" className="admin-button" disabled={saving}>
          {saving ? 'Guardando…' : mode === 'create' ? 'Dar acceso' : 'Guardar cambios'}
        </button>
        <button type="button" className="admin-button admin-button-secondary" disabled={saving} onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  )
}

export function NewGrantPage() {
  const { active } = useCampus()
  const canManage = useCanManageAccess()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const request = useAccessData()
  const [created, setCreated] = useState(null)

  if (!canManage) return <AdminPage title="Dar acceso" {...LIST}><Notice role="alert">{ADMIN_MESSAGES.denied}</Notice></AdminPage>
  if (!online) return <AdminPage title="Dar acceso" {...LIST}><Notice>{ADMIN_MESSAGES.offlineSettings}</Notice></AdminPage>

  return (
    <AdminPage title="Dar acceso" {...LIST}>
      {created && (
        <div className="admin-notice" role="status">
          <p><strong>{created.status === 'pending' ? 'Acceso pendiente.' : 'Acceso activo.'}</strong></p>
          {created.status === 'pending' && <p>Se activará cuando esta persona inicie sesión con esa cuenta de Google.</p>}
          <Link to={`/administrar/acceso/${created.id}`}>Ver acceso</Link>
        </div>
      )}
      {request.status === 'loading' && <Skeleton lines={5} label="Cargando tipos de acceso" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={request.reload} />}
      {request.status === 'success' && !created && (
        <GrantForm
          mode="create"
          data={request.data}
          courseName={active.course.name}
          onCancel={() => navigate('/administrar/acceso')}
          onSubmit={async ({ email, roleId, permissions }) => {
            try {
              setCreated(await createGrant(grantPayload({ email, membership: active, roleId, permissions })))
              return null
            } catch (caught) {
              return accessErrorMessage(caught)
            }
          }}
        />
      )}
    </AdminPage>
  )
}

export function EditGrantPage() {
  const { grantId } = useParams()
  const { active } = useCampus()
  const account = useAccount()
  const canManage = useCanManageAccess()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const request = useAccessData()
  const grant = request.status === 'success' ? request.data.grants.find((item) => item.id === grantId) : null
  const detailPath = `/administrar/acceso/${grantId}`
  const back = { back: detailPath, backLabel: 'Acceso' }
  const locked = useMemo(
    () => grant && (isOwnGrant(grant, account.user?.email) || grant.status === 'revoked'),
    [grant, account.user?.email],
  )

  if (!canManage) return <AdminPage title="Editar acceso" {...back}><Notice role="alert">{ADMIN_MESSAGES.denied}</Notice></AdminPage>
  if (!online) return <AdminPage title="Editar acceso" {...back}><Notice>{ADMIN_MESSAGES.offlineSettings}</Notice></AdminPage>

  return (
    <AdminPage title="Editar acceso" {...back}>
      {request.status === 'loading' && <Skeleton lines={5} label="Cargando acceso" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={request.reload} />}
      {request.status === 'success' && !grant && <Notice role="alert">{NOT_HERE}</Notice>}
      {grant && locked && <Notice>{grant.status === 'revoked' ? ADMIN_MESSAGES.grantRevoked : 'Este es tu propio acceso.'}</Notice>}
      {grant && !locked && (
        <GrantForm
          mode="edit"
          grant={grant}
          data={request.data}
          courseName={active.course.name}
          onCancel={() => navigate(detailPath)}
          onSubmit={async ({ roleId, permissions }) => {
            const changes = grantChanges(grant, { roleId, permissions })
            if (!Object.keys(changes).length) {
              navigate(detailPath)
              return null
            }
            try {
              await updateGrant(grant.id, changes)
              navigate(detailPath, { replace: true })
              return null
            } catch (caught) {
              return accessErrorMessage(caught)
            }
          }}
        />
      )}
    </AdminPage>
  )
}
