import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { SELF_HOSTED } from './config.js'
import {
  getContribution,
  getTransparency,
} from './api.js'
import {
  contributionSheet,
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
import PublicSheetPage from './pages/PublicSheetPage.jsx'
import BottomNav from './components/BottomNav.jsx'
import PrivateApp, { LoadingScreen } from './account/PrivateApp.jsx'
import { AccountProvider } from './account/AccountContext.jsx'
import { ProgressProvider } from './account/ProgressSync.jsx'
import { CampusProvider, useCampus } from './account/CampusContext.jsx'
import AdminLayout, {
  AdminComingSoon,
  AdminModule,
  AdminNotFound,
} from './admin/AdminLayout.jsx'
import AdminHomePage from './admin/AdminHomePage.jsx'
import IntegrationsPage from './admin/integrations/IntegrationsPage.jsx'
import TreasuryPage from './admin/treasury/TreasuryPage.jsx'
import CollectionPage from './admin/treasury/CollectionPage.jsx'
import NewCollectionPage from './admin/treasury/NewCollectionPage.jsx'
import { ContributionPage as AdminContributionPage, ExpensePage } from './admin/treasury/MovementPages.jsx'
import { NewSalePage, SalePage } from './admin/sales/SalePages.jsx'
import {
  AssignmentDetailAdminPage,
  AssignmentsListPage,
  EditAssignmentPage,
  NewAssignmentPage,
} from './admin/assignments/AssignmentPages.jsx'
import { AccessListPage, EditGrantPage, GrantPage, NewGrantPage } from './admin/access/AccessPages.jsx'
import { AiPage, SettingsPage } from './admin/ai/SettingsPages.jsx'
import { ContributionsPage, MemberCollectionPage, MemberSalePage } from './member/ContributionsPages.jsx'
import AssistantPage from './member/AssistantPage.jsx'
import PushLinker from './components/PushLinker.jsx'
import { CviAssignmentPage, SubjectPage } from './external/CviContent.jsx'
import { CookiesPage, LegalIndexPage, PrivacyPage, TermsPage } from './legal/LegalPages.jsx'

const REQUIRED_TRANSPARENCY_OPTIONS = [
  { label: 'Aportes', slug: 'aportes' },
  { label: 'Gastos', slug: 'gastos' },
]

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    const section = pathname === '/' && hash && document.getElementById(hash.slice(1))
    if (section) {
      section.scrollIntoView({ block: 'start', behavior: 'instant' })
      return
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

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
          <MenuLink key={option.slug} to={option.slug === 'aportes' ? '/aportes' : `/transparencia/${option.slug}`}>
            {option.label}
          </MenuLink>
        ))}
      </div>
    </StandardPage>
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
      <StandardPage title="Aportes" titleText="Aportes — eztram Campus" backTo="/aportes">
        <p role="status">Cargando...</p>
      </StandardPage>
    )
  }

  if (request.status === 'error') {
    return (
      <StandardPage title="Aportes" titleText="Aportes — eztram Campus" backTo="/aportes">
        <p role="alert">No se pudo cargar.</p>
      </StandardPage>
    )
  }

  const sheet = contributionSheet(request.data)

  return (
    <StandardPage
      title={sheet.title}
      titleText={`${sheet.title} — eztram Campus`}
      backTo="/aportes"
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

const COMING_SOON_MODULES = [
  ['horario', 'Horario'],
  ['calendario', 'Calendario'],
  ['estudiantes', 'Estudiantes'],
  ['materias', 'Materias'],
  ['notificaciones', 'Notificaciones'],
]

function adminModule(module, title, element) {
  return <AdminModule module={module} title={title}>{element}</AdminModule>
}

function isAdminPath(pathname) {
  return pathname === '/administrar' || pathname.startsWith('/administrar/')
}

function AuthenticatedApp() {
  const { pathname } = useLocation()
  const campus = useCampus()
  const adminMode = !SELF_HOSTED && isAdminPath(pathname)

  if (campus.status === 'loading') return <LoadingScreen />
  if (!campus.active && pathname !== '/cuenta') {
    return (
      <div className="app-shell">
        <main className="page">
          <h1>eztram Campus</h1>
          <p role="status">Tu cuenta no tiene un curso activo en eztram Campus.</p>
        </main>
        <BottomNav />
      </div>
    )
  }

  return (
    <div className={adminMode ? 'app-shell admin-mode' : 'app-shell'}>
      {!SELF_HOSTED && <PushLinker />}
      <div className="app-content">
        <Routes key={campus.active?.courseId ?? 'no-course'}>
          {!SELF_HOSTED && (
            <>
              <Route path="/administrar" element={<AdminLayout />}>
                <Route index element={<AdminHomePage />} />
                <Route path="integraciones" element={adminModule('integraciones', 'Integraciones', <IntegrationsPage />)} />
                <Route path="tesoreria" element={adminModule('tesoreria', 'Tesorería', <TreasuryPage />)} />
                <Route path="tesoreria/nueva" element={adminModule('tesoreria', 'Nueva hoja', <NewCollectionPage />)} />
                <Route path="tesoreria/aporte" element={adminModule('tesoreria', 'Registrar aporte', <AdminContributionPage />)} />
                <Route path="tesoreria/gasto" element={adminModule('tesoreria', 'Registrar gasto', <ExpensePage />)} />
                <Route path="tesoreria/ventas/nueva" element={adminModule('tesoreria', 'Nueva venta', <NewSalePage />)} />
                <Route path="tesoreria/ventas/:saleId" element={adminModule('tesoreria', 'Venta', <SalePage />)} />
                <Route path="tesoreria/:collectionId" element={adminModule('tesoreria', 'Hoja de cobro', <CollectionPage />)} />
                <Route path="asignaciones" element={adminModule('asignaciones', 'Asignaciones', <AssignmentsListPage />)} />
                <Route path="asignaciones/nueva" element={adminModule('asignaciones', 'Nueva asignación', <NewAssignmentPage />)} />
                <Route path="asignaciones/:assignmentId" element={adminModule('asignaciones', 'Asignación', <AssignmentDetailAdminPage />)} />
                <Route path="asignaciones/:assignmentId/editar" element={adminModule('asignaciones', 'Editar asignación', <EditAssignmentPage />)} />
                <Route path="ia" element={adminModule('ia', 'IA', <AiPage />)} />
                <Route path="acceso" element={adminModule('acceso', 'Acceso', <AccessListPage />)} />
                <Route path="acceso/nuevo" element={adminModule('acceso', 'Dar acceso', <NewGrantPage />)} />
                <Route path="acceso/:grantId" element={adminModule('acceso', 'Acceso', <GrantPage />)} />
                <Route path="acceso/:grantId/editar" element={adminModule('acceso', 'Editar acceso', <EditGrantPage />)} />
                <Route path="configuracion" element={adminModule('configuracion', 'Configuración', <SettingsPage />)} />
                {COMING_SOON_MODULES.map(([key, title]) => (
                  <Route key={key} path={key} element={adminModule(key, title, <AdminComingSoon title={title} />)} />
                ))}
                <Route path="*" element={<AdminNotFound />} />
              </Route>
              <Route path="/transparencia" element={<TransparencyPage />} />
              <Route path="/transparencia/aportes" element={<Navigate to="/aportes" replace />} />
              <Route path="/transparencia/aportes/:slug" element={<ContributionPage />} />
              <Route path="/transparencia/gastos" element={<ExpensesPage />} />
              <Route path="/aportes" element={<ContributionsPage />} />
              <Route path="/aportes/ventas/:saleId" element={<MemberSalePage />} />
              <Route path="/aportes/:collectionId" element={<MemberCollectionPage />} />
              <Route path="/asistente" element={<AssistantPage />} />
              <Route path="/galeria" element={<GalleryPage />} />
              <Route path="/asignaciones/cvi/:id" element={<CviAssignmentPage />} />
              <Route path="/tareas/cvi/:id" element={<CviAssignmentPage />} />
              <Route path="/notificaciones" element={<NotificationsPage />} />
            </>
          )}
          <Route path="/inicio" element={<HomePage />} />
          <Route path="/horario" element={<SchedulePage />} />
          <Route path="/calendario" element={<Navigate to="/horario?view=month" replace />} />
          <Route path="/asignaciones" element={<AssignmentsPage />} />
          <Route path="/asignaciones/:id" element={<AssignmentDetailPage />} />
          <Route path="/tareas" element={<AssignmentsPage />} />
          <Route path="/tareas/:id" element={<AssignmentDetailPage />} />
          <Route path="/materias/:subjectId" element={<SubjectPage />} />
          <Route path="/estudiantes" element={<StudentsPage />} />
          <Route path="/cuenta" element={<AccountPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
      {!adminMode && <BottomNav />}
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<AccountProvider><LandingPage /></AccountProvider>} />
        {!SELF_HOSTED && (
          <>
            <Route path="/p/:token" element={<PublicSheetPage />} />
            <Route path="/legal" element={<LegalIndexPage />} />
            <Route path="/legal/terminos" element={<TermsPage />} />
            <Route path="/legal/privacidad" element={<PrivacyPage />} />
            <Route path="/legal/cookies" element={<CookiesPage />} />
          </>
        )}
        <Route path="*" element={(
          <AccountProvider>
            <PrivateApp><CampusProvider><ProgressProvider><AuthenticatedApp /></ProgressProvider></CampusProvider></PrivateApp>
          </AccountProvider>
        )} />
      </Routes>
    </>
  )
}
