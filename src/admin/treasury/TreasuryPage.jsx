import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Plus } from 'lucide-react'
import { useCampus } from '../../account/CampusContext.jsx'
import { getExpenses } from '../../api.js'
import { expenseData, formatExpenseDate, formatMoney, fundSourceName, receiptHref } from '../../expenses.js'
import { useOnlineStatus } from '../../hooks.js'
import { formatCents } from '../money.js'
import { treasuryPermissions } from '../permissions.js'
import { listSales } from '../sales/api.js'
import { isSaleOpen, saleErrorMessage, saleStatusLabel, transactionsLabel, unitsSoldLabel } from '../sales/model.js'
import { AdminPage, ErrorNotice, Progress, Skeleton } from '../ui.jsx'
import { useAdminRequest } from '../useAdminRequest.js'
import { getTreasury, listCollections } from './api.js'

function TreasuryTotals({ treasury }) {
  const { currency } = treasury
  return (
    <section className="treasury-totals" aria-label="Resumen del dinero">
      <div className="treasury-available">
        <span className="label">Disponible</span>
        <strong>{formatCents(treasury.availableCents, currency)}</strong>
      </div>
      <dl className="treasury-secondary">
        <div>
          <dt>Recaudado</dt>
          <dd>{formatCents(treasury.receivedCents, currency)}</dd>
        </div>
        <div>
          <dt>Gastado</dt>
          <dd>{formatCents(treasury.spentCents, currency)}</dd>
        </div>
      </dl>
    </section>
  )
}

export function CollectionCard({ collection, to }) {
  const { summary, currency } = collection
  const partial = summary.partial > 0 ? ` · ${summary.partial} ${summary.partial === 1 ? 'parcial' : 'parciales'}` : ''
  return (
    <Link className="collection-card" to={to}>
      <div className="collection-card-heading">
        <strong>{collection.title}</strong>
        {collection.status !== 'open' && <span className="status-tag">Cerrada</span>}
      </div>
      <p className="collection-card-amounts">
        <strong>{formatCents(summary.collectedCents, currency)}</strong> de {formatCents(summary.expectedCents, currency)}
      </p>
      <p className="collection-card-counts">
        {summary.paid} pagaron{partial} · {summary.pending} pendientes
      </p>
      <div className="collection-card-progress">
        <Progress value={summary.progress} label={`Progreso de ${collection.title}`} />
        <span>{summary.progress}%</span>
      </div>
      <span className="collection-card-link">Ver hoja <ChevronRight aria-hidden="true" /></span>
    </Link>
  )
}

export function SaleCard({ sale }) {
  const { summary, currency } = sale
  return (
    <Link className="collection-card sale-card" to={`/administrar/tesoreria/ventas/${sale.id}`}>
      <div className="collection-card-heading">
        <strong>{sale.title}</strong>
        {!isSaleOpen(sale) && <span className="status-tag">{saleStatusLabel(sale.status)}</span>}
        {sale.visibility === 'admins' && <span className="status-tag">Solo administradores</span>}
      </div>
      <p className="collection-card-amounts">
        <strong>{formatCents(summary.revenueCents, currency)}</strong> recaudados
      </p>
      <p className="collection-card-counts">
        {unitsSoldLabel(summary.unitsSold)} · {transactionsLabel(summary.transactionsCount)}
      </p>
      <span className="collection-card-link">Ver venta <ChevronRight aria-hidden="true" /></span>
    </Link>
  )
}

function SalesSection({ request, archivedRequest, onShowArchived, canManage, online }) {
  return (
    <section className="admin-section" aria-labelledby="sales-title">
      <div className="admin-section-heading">
        <h2 id="sales-title" className="label">Ventas</h2>
        {canManage && online && (
          <Link className="admin-text-button" to="/administrar/tesoreria/ventas/nueva">
            <Plus aria-hidden="true" />Nueva venta
          </Link>
        )}
      </div>
      {(request.status === 'loading' || request.status === 'idle') && <Skeleton lines={2} label="Cargando ventas" />}
      {request.status === 'error' && (
        <ErrorNotice error={request.error} message={saleErrorMessage(request.error)} onRetry={request.reload} />
      )}
      {request.status === 'success' && (
        <>
          {!request.data.length && <p className="admin-muted">No hay ventas.</p>}
          <div className="collection-grid">
            {request.data.map((sale) => <SaleCard key={sale.id} sale={sale} />)}
          </div>
          {!archivedRequest && (
            <button type="button" className="admin-text-button" onClick={onShowArchived}>Ver archivadas</button>
          )}
        </>
      )}
      {archivedRequest?.status === 'loading' && <Skeleton lines={2} label="Cargando ventas archivadas" />}
      {archivedRequest?.status === 'error' && (
        <ErrorNotice
          error={archivedRequest.error}
          message={saleErrorMessage(archivedRequest.error)}
          onRetry={archivedRequest.reload}
        />
      )}
      {archivedRequest?.status === 'success' && (
        <div className="collection-closed">
          <h3 className="label">Ventas archivadas</h3>
          {!archivedRequest.data.length && <p className="admin-muted">No hay ventas archivadas.</p>}
          <div className="collection-grid">
            {archivedRequest.data.map((sale) => <SaleCard key={sale.id} sale={sale} />)}
          </div>
        </div>
      )}
    </section>
  )
}

export function TreasuryContent({
  request,
  permissions,
  closedRequest,
  onShowClosed,
  sales = null,
  online = true,
  expensesRequest = null,
}) {
  const canSeeTotals = permissions.viewCollections || permissions.viewTransparency
  const loaded = request.status === 'success'

  return (
    <>
      {canSeeTotals && (request.status === 'loading' || request.status === 'idle') && (
        <Skeleton lines={4} label="Cargando tesorería" />
      )}
      {canSeeTotals && request.status === 'error' && <ErrorNotice error={request.error} onRetry={request.reload} />}
      {canSeeTotals && loaded && <TreasuryTotals treasury={request.data} />}

      {permissions.viewCollections && loaded && (
        <section className="admin-section" aria-labelledby="collections-title">
          <div className="admin-section-heading">
            <h2 id="collections-title" className="label">Hojas de cobro</h2>
            {permissions.manageCollections && (
              <Link className="admin-text-button" to="/administrar/tesoreria/nueva">
                <Plus aria-hidden="true" />Nueva hoja
              </Link>
            )}
          </div>
          {!request.data.openCollections.length && <p className="admin-muted">No hay hojas abiertas.</p>}
          <div className="collection-grid">
            {request.data.openCollections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} to={`/administrar/tesoreria/${collection.id}`} />
            ))}
          </div>
          {!closedRequest && (
            <button type="button" className="admin-text-button" onClick={onShowClosed}>Ver hojas cerradas</button>
          )}
          {closedRequest?.status === 'loading' && <Skeleton lines={2} label="Cargando hojas cerradas" />}
          {closedRequest?.status === 'error' && <ErrorNotice error={closedRequest.error} onRetry={closedRequest.reload} />}
          {closedRequest?.status === 'success' && (
            <div className="collection-closed">
              <h3 className="label">Hojas cerradas</h3>
              {!closedRequest.data.length && <p className="admin-muted">No hay hojas cerradas.</p>}
              <div className="collection-grid">
                {closedRequest.data.map((collection) => (
                  <CollectionCard key={collection.id} collection={collection} to={`/administrar/tesoreria/${collection.id}`} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {permissions.viewSales && sales && (
        <SalesSection
          request={sales.request}
          archivedRequest={sales.archivedRequest}
          onShowArchived={sales.onShowArchived}
          canManage={permissions.manageSales}
          online={online}
        />
      )}

      {(permissions.viewTransparency || permissions.manageTransparency) && (
        <MovementsSection canManage={permissions.manageTransparency} expensesRequest={expensesRequest} />
      )}
    </>
  )
}

const RECENT_EXPENSES = 5

/**
 * The published expense statement (`/public/transparency/expenses`) is not course-scoped,
 * so it is only shown for the course it belongs to: the default course. Other courses keep
 * the production behaviour (movement buttons only). BACKEND CHANGE REQUIRED: a
 * course-scoped admin expense list.
 */
export function publishedStatementCourse(courseId, context) {
  return Boolean(courseId) && (!context?.defaultCourseId || courseId === context.defaultCourseId)
}

/**
 * "Movimientos": what has been spent, from which money, with its receipt.
 * Reads the published expense statement (the same data as Transparencia → Gastos).
 */
export function MovementsSection({ canManage, expensesRequest }) {
  const expenses = expensesRequest?.status === 'success' ? expenseData(expensesRequest.data).expenses : []
  const recent = expenses.slice(0, RECENT_EXPENSES)

  return (
    <section className="admin-section" aria-labelledby="movements-title">
      <h2 id="movements-title" className="label">Movimientos</h2>
      {canManage && (
        <div className="admin-action-list">
          <Link to="/administrar/tesoreria/aporte"><Plus aria-hidden="true" />Registrar aporte</Link>
          <Link to="/administrar/tesoreria/gasto"><Plus aria-hidden="true" />Registrar gasto</Link>
        </div>
      )}
      {expensesRequest && (
        <div className="treasury-expenses">
          <h3 className="label">Gastos registrados</h3>
          {expensesRequest.status === 'loading' && <Skeleton lines={3} label="Cargando gastos" />}
          {expensesRequest.status === 'error' && <ErrorNotice error={expensesRequest.error} onRetry={expensesRequest.reload} />}
          {expensesRequest.status === 'success' && !recent.length && <p className="admin-muted">No hay gastos registrados.</p>}
          {recent.length > 0 && (
            <ul className="resource-rows treasury-expense-list">
              {recent.map((expense) => {
                const receipt = receiptHref(expense.receipt)
                return (
                  <li key={expense.id}>
                    <div className="treasury-expense-text">
                      <strong>{expense.title}</strong>
                      <span className="admin-muted">
                        {formatExpenseDate(expense.spent_at)} · De: {fundSourceName(expense.fund_source)}
                      </span>
                      {receipt && <a href={receipt} target="_blank" rel="noopener noreferrer">Ver comprobante</a>}
                    </div>
                    <strong className="treasury-expense-amount">{formatMoney(expense.amount)}</strong>
                  </li>
                )
              })}
            </ul>
          )}
          {expenses.length > 0 && (
            <Link className="admin-text-button" to="/transparencia/gastos">
              {expenses.length > RECENT_EXPENSES ? `Ver los ${expenses.length} gastos` : 'Ver detalle'}
              <ChevronRight aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </section>
  )
}

export default function TreasuryPage() {
  const { active, capabilities, context } = useCampus()
  const permissions = treasuryPermissions(capabilities)
  const showStatement = publishedStatementCourse(active.courseId, context)
  const courseId = active.courseId
  const online = useOnlineStatus()
  const [showClosed, setShowClosed] = useState(false)
  const [showArchived, setShowArchived] = useState(false)

  const treasury = useAdminRequest((signal) => getTreasury(courseId, signal), [courseId], {
    enabled: permissions.viewCollections || permissions.viewTransparency,
  })
  const closed = useAdminRequest((signal) => listCollections(courseId, 'closed', signal), [courseId], { enabled: showClosed })
  const sales = useAdminRequest((signal) => listSales(courseId, {}, signal), [courseId], { enabled: permissions.viewSales })
  const archived = useAdminRequest((signal) => listSales(courseId, { status: 'archived' }, signal), [courseId], {
    enabled: permissions.viewSales && showArchived,
  })
  const expenses = useAdminRequest((signal) => getExpenses(signal), [courseId], {
    enabled: showStatement && (permissions.viewTransparency || permissions.manageTransparency),
  })

  return (
    <AdminPage title="Tesorería" className="treasury-page">
      <TreasuryContent
        request={treasury}
        permissions={permissions}
        closedRequest={showClosed ? closed : null}
        onShowClosed={() => setShowClosed(true)}
        sales={{
          request: sales,
          archivedRequest: showArchived ? archived : null,
          onShowArchived: () => setShowArchived(true),
        }}
        online={online}
        expensesRequest={showStatement ? expenses : null}
      />
    </AdminPage>
  )
}
