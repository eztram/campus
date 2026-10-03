import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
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
import AccountPage from './pages/AccountPage.jsx'
import StudentsPage from './pages/StudentsPage.jsx'
import HomePage from './pages/HomePage.jsx'
import ExpensesPage from './pages/ExpensesPage.jsx'
import LandingPage from './pages/LandingPage.jsx'
import BottomNav from './components/BottomNav.jsx'
import PrivateApp from './account/PrivateApp.jsx'
import { AccountProvider } from './account/AccountContext.jsx'
import { CookiesPage, LegalIndexPage, PrivacyPage, TermsPage } from './legal/LegalPages.jsx'

const REQUIRED_TRANSPARENCY_OPTIONS = [
  { label: 'Aportes', slug: 'aportes' },
  { label: 'Gastos', slug: 'gastos' },
]

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}

function PageTitle({ children }) {
  useEffect(() => {
    document.title = children
  }, [children])

  return null
}

function BackLink({ to }) {
  return (
    <Link className="back-link" to={to} aria-label="Volver">
      <ArrowLeft aria-hidden="true" />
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

function TransparencyPage() {
  const request = useRequest(getTransparency, [])
  const remoteOptions =
    request.status === 'success' ? transparencyOptions(request.data) : []
  const options = [
    ...REQUIRED_TRANSPARENCY_OPTIONS.map((required) =>
      remoteOptions.find((option) => option.slug === required.slug) ?? required),
    ...remoteOptions.filter((option) =>
      !REQUIRED_TRANSPARENCY_OPTIONS.some((required) => required.slug === option.slug)),
  ]

  return (
    <StandardPage title="Transparencia" titleText="Transparencia — eztram Campus" backTo="/inicio">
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
      titleText="Aportes — eztram Campus"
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
      <StandardPage title="Aportes" titleText="Aportes — eztram Campus" backTo="/transparencia/aportes">
        <p role="status">Cargando...</p>
      </StandardPage>
    )
  }

  if (request.status === 'error') {
    return (
      <StandardPage title="Aportes" titleText="Aportes — eztram Campus" backTo="/transparencia/aportes">
        <p role="alert">No se pudo cargar.</p>
      </StandardPage>
    )
  }

  const sheet = contributionSheet(request.data)

  return (
    <StandardPage
      title={sheet.title}
      titleText={`${sheet.title} — eztram Campus`}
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
      <PageTitle>No encontrado — eztram Campus</PageTitle>
      <BackLink to="/inicio" />
      <p>No encontrado.</p>
    </main>
  )
}

function AuthenticatedApp() {
  return (
    <div className="app-shell">
      <div className="app-content">
        <Routes>
          <Route path="/inicio" element={<HomePage />} />
          <Route path="/transparencia" element={<TransparencyPage />} />
          <Route path="/transparencia/aportes" element={<ContributionsPage />} />
          <Route path="/transparencia/aportes/:slug" element={<ContributionPage />} />
          <Route path="/transparencia/gastos" element={<ExpensesPage />} />
          <Route path="/galeria" element={<GalleryPage />} />
          <Route path="/horario" element={<SchedulePage />} />
          <Route path="/calendario" element={<Navigate to="/horario?view=month" replace />} />
          <Route path="/asignaciones" element={<AssignmentsPage />} />
          <Route path="/asignaciones/:id" element={<AssignmentDetailPage />} />
          <Route path="/estudiantes" element={<StudentsPage />} />
          <Route path="/notificaciones" element={<NotificationsPage />} />
          <Route path="/cuenta" element={<AccountPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
      <BottomNav />
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<AccountProvider><LandingPage /></AccountProvider>} />
        <Route path="/legal" element={<LegalIndexPage />} />
        <Route path="/legal/terminos" element={<TermsPage />} />
        <Route path="/legal/privacidad" element={<PrivacyPage />} />
        <Route path="/legal/cookies" element={<CookiesPage />} />
        <Route path="*" element={(
          <AccountProvider>
            <PrivateApp><AuthenticatedApp /></PrivateApp>
          </AccountProvider>
        )} />
      </Routes>
    </>
  )
}
