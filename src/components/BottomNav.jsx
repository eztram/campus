import { NavLink } from 'react-router-dom'
import { CalendarDays, CircleUser, Home, ListTodo, MessageSquareText, Users } from 'lucide-react'
import { useCampus } from '../account/CampusContext.jsx'

const ITEMS = [
  [Home, 'Inicio', '/inicio'],
  [CalendarDays, 'Horario', '/horario'],
  [ListTodo, 'Tareas', '/asignaciones'],
  [Users, 'Estudiantes', '/estudiantes'],
  [CircleUser, 'Cuenta', '/cuenta'],
]
const ASSISTANT = [MessageSquareText, 'Asistente', '/asistente']

/** Maximum five items: when the member assistant is enabled it takes Estudiantes' place. */
export function navigationItems(capabilities) {
  return capabilities?.canUseMemberAI?.() ? ITEMS.map((item) => (item[2] === '/estudiantes' ? ASSISTANT : item)) : ITEMS
}

export default function BottomNav() {
  const { capabilities } = useCampus()
  const items = navigationItems(capabilities)
  return (
    <nav className="bottom-nav" aria-label="Navegación principal" style={{ '--bottom-nav-items': items.length }}>
      {items.map(([Icon, label, to]) => (
        <NavLink key={to} to={to} end={to === '/inicio'}>
          <Icon className="bottom-nav-icon" aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
