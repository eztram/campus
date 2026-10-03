import { NavLink } from 'react-router-dom'
import { CalendarDays, CircleUser, Home, ListTodo, Users } from 'lucide-react'

const ITEMS = [
  [Home, 'Inicio', '/inicio'],
  [CalendarDays, 'Horario', '/horario'],
  [ListTodo, 'Tareas', '/asignaciones'],
  [Users, 'Estudiantes', '/estudiantes'],
  [CircleUser, 'Cuenta', '/cuenta'],
]

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {ITEMS.map(([Icon, label, to]) => (
        <NavLink key={to} to={to} end={to === '/inicio'}>
          <Icon className="bottom-nav-icon" aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
