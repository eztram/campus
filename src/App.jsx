import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useParams } from 'react-router-dom'
import {
  getContribution,
  getContributions,
  getTransparency,
} from './api.js'
import {
  contributionSheet,
  contributionSheets,
  transparencyOptions,
} from './data.js'
import { useRequest } from './hooks.js'
import GalleryPage from './GalleryPage.jsx'
import AssignmentDetailPage from './pages/AssignmentDetailPage.jsx'
import AssignmentsPage from './pages/AssignmentsPage.jsx'
import SchedulePage from './pages/SchedulePage.jsx'
import NotificationsPage from './pages/NotificationsPage.jsx'
import InstallElo from './components/InstallElo.jsx'
import NotificationTeaser from './components/NotificationTeaser.jsx'
import AccountPage from './pages/AccountPage.jsx'

const FALLBACK_OPTIONS = [{ label: 'Aportes', slug: 'aportes' }]

function PageTitle({ children }) {
  useEffect(() => {
    document.title = children
  }, [children])

  return null
}

function BackLink({ to }) {
  return (
    <Link className="back-link" to={to} aria-label="Volver">
      ←
    </Link>
  )
}

function MenuLink({ to, children }) {
  return (
    <Link className="box-link" to={to}>
      {children}
    </Link>
  )
}

function StandardPage({ title, titleText, backTo, children }) {
  return (
    <main className="page">
      <PageTitle>{titleText}</PageTitle>
      <BackLink to={backTo} />
      <h1>{title}</h1>
      {children}
    </main>
  )
}

function HomePage() {
  return (
    <main className="home">
      <PageTitle>ELO</PageTitle>
      <h1>ELO</h1>
      <div className="box-list home-actions">
        <MenuLink to="/horario">Horario</MenuLink>
        <MenuLink to="/asignaciones">Asignaciones</MenuLink>
        <MenuLink to="/transparencia">Transparencia</MenuLink>
        <MenuLink to="/galeria">Galería</MenuLink>
      </div>
      <div className="home-secondary-actions">
        <Link to="/notificaciones">Notificaciones</Link>
        <Link to="/cuenta">Cuenta</Link>
        <InstallElo compact />
      </div>
      <NotificationTeaser />
    </main>
  )
}

function TransparencyPage() {
  const request = useRequest(getTransparency, [])
  const remoteOptions =
    request.status === 'success' ? transparencyOptions(request.data) : []
  const options = remoteOptions.length ? remoteOptions : FALLBACK_OPTIONS

  return (
    <StandardPage title="Transparencia" titleText="Transparencia — ELO" backTo="/">
      <div className="box-list">
        {options.map((option) => (
          <MenuLink key={option.slug} to={`/transparencia/${option.slug}`}>
            {option.label}
          </MenuLink>
        ))}
      </div>
    </StandardPage>
  )
}

function ContributionsPage() {
  const request = useRequest(getContributions, [])

  return (
    <StandardPage
      title="Aportes"
      titleText="Aportes — ELO"
      backTo="/transparencia"
    >
      {request.status === 'loading' && <p role="status">Cargando...</p>}
      {request.status === 'error' && <p role="alert">No se pudo cargar.</p>}
      {request.status === 'success' && (
        <ContributionList data={request.data} />
      )}
    </StandardPage>
  )
}

function ContributionList({ data }) {
  const sheets = contributionSheets(data)

  if (!sheets.length) return <p>No hay aportes publicados.</p>

  return (
    <div className="box-list">
      {sheets.map((sheet) => (
        <MenuLink
          key={sheet.slug}
          to={`/transparencia/aportes/${sheet.slug}`}
        >
          {sheet.title}
        </MenuLink>
      ))}
    </div>
  )
}

const COLUMN_DEFINITIONS = [
  { key: 'concept', label: 'Concepto' },
  { key: 'description', label: 'Descripción' },
  { key: 'amount', label: 'Monto' },
  { key: 'date', label: 'Fecha' },
]

function hasValue(value) {
  return value !== undefined && value !== null && value !== ''
}

function ContributionTable({ rows }) {
  const columns = COLUMN_DEFINITIONS.filter((column) =>
    rows.some((row) => hasValue(row?.[column.key])),
  )

  if (!rows.length || !columns.length) return null

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col">{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={row.id ?? rowIndex}>
              {columns.map((column) => (
                <td key={column.key}>{row?.[column.key] ?? ''}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ContributionPage() {
  const { slug } = useParams()
  const request = useRequest(
    (signal) => getContribution(slug, signal),
    [slug],
  )

  if (request.status === 'loading') {
    return (
      <StandardPage title="Aportes" titleText="Aportes — ELO" backTo="/transparencia/aportes">
        <p role="status">Cargando...</p>
      </StandardPage>
    )
  }

  if (request.status === 'error') {
    return (
      <StandardPage title="Aportes" titleText="Aportes — ELO" backTo="/transparencia/aportes">
        <p role="alert">No se pudo cargar.</p>
      </StandardPage>
    )
  }

  const sheet = contributionSheet(request.data)

  return (
    <StandardPage
      title={sheet.title}
      titleText={`${sheet.title} — ELO`}
      backTo="/transparencia/aportes"
    >
      {sheet.description && <p className="description">{sheet.description}</p>}
      <ContributionTable rows={sheet.rows} />
    </StandardPage>
  )
}

function NotFoundPage() {
  return (
    <main className="page">
      <PageTitle>No encontrado — ELO</PageTitle>
      <BackLink to="/" />
      <p>No encontrado.</p>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/transparencia" element={<TransparencyPage />} />
      <Route path="/transparencia/aportes" element={<ContributionsPage />} />
      <Route path="/transparencia/aportes/:slug" element={<ContributionPage />} />
      <Route path="/galeria" element={<GalleryPage />} />
      <Route path="/horario" element={<SchedulePage />} />
      <Route path="/calendario" element={<Navigate to="/horario?view=month" replace />} />
      <Route path="/asignaciones" element={<AssignmentsPage />} />
      <Route path="/asignaciones/:id" element={<AssignmentDetailPage />} />
      <Route path="/notificaciones" element={<NotificationsPage />} />
      <Route path="/cuenta" element={<AccountPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
