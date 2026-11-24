import { Link, useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useCampus } from '../account/CampusContext.jsx'
import { groupActivity, normalizeActivity } from './activity.js'
import { getActivity } from './api.js'
import { formatTime } from './dates.js'
import { PERMISSIONS, visibleAdminModules } from './permissions.js'
import { ErrorNotice, Skeleton, useAdminTitle } from './ui.jsx'
import { useAdminRequest } from './useAdminRequest.js'

function channelLabel(channel) {
  if (channel === 'campus_pwa') return ' · desde Campus'
  if (channel === 'dash') return ' · desde Dash'
  return ''
}

export function ActivityList({ entries, timeZone, now }) {
  const groups = groupActivity(entries, timeZone, now)
  if (!groups.length) return <p className="admin-muted">Sin actividad reciente.</p>
  return groups.map(([label, items]) => (
    <div className="activity-group" key={label}>
      <h3>{label}</h3>
      <ul>
        {items.map((entry) => (
          <li key={entry.id}>
            <p><strong>{entry.actor}</strong> {entry.description}</p>
            <span>
              {entry.module}
              {entry.viaAI ? ' · con IA' : ''}
              {channelLabel(entry.channel)}
              {' · '}
              {formatTime(entry.at, timeZone)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  ))
}

function RecentActivity({ courseId, timeZone }) {
  const request = useAdminRequest((signal) => getActivity(courseId, { limit: 15 }, signal), [courseId])
  return (
    <section className="admin-activity" aria-labelledby="activity-title">
      <h2 id="activity-title" className="label">Actividad reciente</h2>
      {request.status === 'loading' && <Skeleton lines={3} label="Cargando actividad" />}
      {request.status === 'error' && <ErrorNotice error={request.error} onRetry={request.reload} />}
      {request.status === 'success' && (
        <ActivityList entries={(request.data ?? []).map(normalizeActivity)} timeZone={timeZone} />
      )}
    </section>
  )
}

export function ModuleList({ modules }) {
  return (
    <nav className="admin-module-list" aria-label="Módulos">
      {modules.map((module) => (
        <Link key={module.key} to={`/administrar/${module.key}`}>
          <span>{module.label}</span>
          <ChevronRight aria-hidden="true" />
        </Link>
      ))}
    </nav>
  )
}

export function AdminHome({ campus, onSwitchCourse }) {
  const { active, capabilities, administrable } = campus
  const modules = visibleAdminModules(capabilities)
  const subtitle = [active?.course?.specialty, active?.organization?.shortName || active?.organization?.name]
    .filter(Boolean)
    .join(' · ')

  return (
    <section className="admin-page admin-home" aria-labelledby="admin-home-title">
      <p className="label">Administración</p>
      <h1 id="admin-home-title">{active?.course?.name}</h1>
      {subtitle && <p className="admin-subtitle">{subtitle}</p>}
      {administrable.length > 1 && (
        <label className="admin-course-switch">
          <span className="label">Curso</span>
          <select value={active?.courseId ?? ''} onChange={(event) => onSwitchCourse(event.target.value)}>
            {administrable.map((item) => <option key={item.courseId} value={item.courseId}>{item.course.name}</option>)}
          </select>
        </label>
      )}
      <div className="admin-home-modules">
        <h2 className="label">Administrar</h2>
        <ModuleList modules={modules} />
      </div>
      <p className="admin-desktop-hint">Elige un módulo en el menú.</p>
      {capabilities.canAdmin(PERMISSIONS.SETTINGS_VIEW) && (
        <RecentActivity courseId={active.courseId} timeZone={capabilities.timezone} />
      )}
    </section>
  )
}

export default function AdminHomePage() {
  useAdminTitle('Administración')
  const campus = useCampus()
  const navigate = useNavigate()
  return (
    <AdminHome
      campus={campus}
      onSwitchCourse={(courseId) => {
        if (campus.setActiveCourse(courseId) !== false) navigate('/administrar')
      }}
    />
  )
}
