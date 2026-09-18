import { NavLink } from 'react-router-dom'

const ITEMS = [
  ['⌂', 'Inicio', '/'],
  ['▦', 'Horario', '/horario'],
  ['✓', 'Tareas', '/asignaciones'],
  ['♙', 'Estudiantes', '/estudiantes'],
  ['○', 'Cuenta', '/cuenta'],
]

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {ITEMS.map(([icon, label, to]) => (
        <NavLink key={to} to={to} end={to === '/'}>
          <span className="bottom-nav-icon" aria-hidden="true">{icon}</span>
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
