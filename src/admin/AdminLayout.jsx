import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowLeft, ExternalLink, WifiOff } from 'lucide-react'
import { useCampus } from '../account/CampusContext.jsx'
import { useOnlineStatus } from '../hooks.js'
import { ADMIN_MESSAGES } from './errors.js'
import { canOpenAdminModule, visibleAdminModules } from './permissions.js'
import { AdminPage, Notice, Skeleton, useAdminTitle } from './ui.jsx'

/** Sections that can still be read from cached data while offline. */
const OFFLINE_READABLE = ['/administrar/asignaciones']

function AdminHeader({ course }) {
  return (
    <header className="admin-header">
      <Link className="admin-exit" to="/inicio">
        <ArrowLeft aria-hidden="true" />
        <span>Campus</span>
      </Link>
      <div className="admin-header-context">
        <strong>{course?.name ?? 'Curso'}</strong>
        <span>Administración</span>
      </div>
    </header>
  )
}

function AdminSidebar({ modules }) {
  return (
    <nav className="admin-sidebar" aria-label="Módulos de administración">
      <p className="label">Administración</p>
      <NavLink to="/administrar" end>Resumen</NavLink>
      {modules.map((module) => <NavLink key={module.key} to={`/administrar/${module.key}`}>{module.label}</NavLink>)}
    </nav>
  )
}

export function AdminShell({ campus, online, offlineReadable = false, children }) {
  useAdminTitle('Administración')
  const modules = visibleAdminModules(campus.capabilities)

  let gate = null
  if (!online && !offlineReadable) {
    gate = (
      <div className="admin-offline" role="status">
        <WifiOff aria-hidden="true" />
        <p><strong>{ADMIN_MESSAGES.offline}</strong></p>
        <p>El resto de Campus sigue disponible con los datos guardados.</p>
      </div>
    )
  } else if (campus.status === 'loading') {
    gate = <Skeleton lines={5} label="Cargando administración" />
  } else if (!modules.length) {
    gate = <Notice role="alert">{ADMIN_MESSAGES.denied}</Notice>
  }

  return (
    <div className="admin-shell">
      <AdminHeader course={campus.active?.course} />
      {gate
        ? <div className="admin-gate">{gate}</div>
        : (
          <div className="admin-body">
            <AdminSidebar modules={modules} />
            <div className="admin-main">{children}</div>
          </div>
        )}
    </div>
  )
}

export default function AdminLayout() {
  const campus = useCampus()
  const online = useOnlineStatus()
  const { pathname } = useLocation()
  const offlineReadable = OFFLINE_READABLE.some((path) => pathname === path || pathname.startsWith(`${path}/`))
  return (
    <AdminShell campus={campus} online={online} offlineReadable={offlineReadable}>
      <Outlet />
    </AdminShell>
  )
}

/** Renders the module only when the active course grants it. */
export function AdminModule({ module, title, children }) {
  const { capabilities } = useCampus()
  if (canOpenAdminModule(capabilities, module)) return children
  return (
    <AdminPage title={title}>
      <Notice role="alert">{ADMIN_MESSAGES.denied}</Notice>
    </AdminPage>
  )
}

export function AdminNotFound() {
  return (
    <AdminPage title="No encontrado">
      <Notice>Esta sección no existe.</Notice>
    </AdminPage>
  )
}

export const DASH_URL = 'https://dash.eztram.co'

export function DashLink({ children = 'Mientras tanto, puedes hacerlo desde Dash.' }) {
  return (
    <p className="admin-dash-link">
      {children}{' '}
      <a href={DASH_URL} target="_blank" rel="noopener noreferrer">Abrir Dash <ExternalLink aria-hidden="true" /></a>
    </p>
  )
}

/** Modules that are managed from Dash for now (same copy as production). */
export function AdminComingSoon({ title }) {
  return (
    <AdminPage title={title}>
      <p className="admin-muted">Este módulo llegará pronto a eztram Campus.</p>
      <DashLink />
    </AdminPage>
  )
}

/** Module that exists in production but whose screens are not recovered into source yet. */
export function AdminPendingModule({ title }) {
  return (
    <AdminPage title={title}>
      <Notice>Esta sección todavía no está disponible en esta versión.</Notice>
      <DashLink />
    </AdminPage>
  )
}
