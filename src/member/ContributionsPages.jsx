import { useEffect } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, Circle, Contrast } from 'lucide-react'
import { getContributions } from '../api.js'
import { useCampus, useCourseCacheKey } from '../account/CampusContext.jsx'
import { contributionSheets } from '../data.js'
import { useCachedRequest } from '../hooks.js'
import { formatLongDay } from '../admin/dates.js'
import { ADMIN_MESSAGES, adminErrorMessage } from '../admin/errors.js'
import { formatCents } from '../admin/money.js'
import { PAYMENT_STATUS } from '../admin/treasury/model.js'
import { SALE_ERRORS, isSaleOpen, saleErrorMessage, unitsSoldLabel } from '../admin/sales/model.js'
import { getMemberCollection, getMemberCollections, getMemberSale, getMemberSales, getMemberTreasury, isFeatureDisabled } from './api.js'

const STATUS_TEXT = { paid: 'Pagado', partial: 'Parcial', exempt: 'Exento', pending: 'Pendiente' }

function BackTo({ to }) {
  return <Link className="back-link" to={to} aria-label="Volver"><ArrowLeft aria-hidden="true" /></Link>
}

function CourseAvailable({ request }) {
  if (request?.status !== 'success' || !request.data) return null
  return (
    <section className="member-available">
      <span className="label">Disponible del curso</span>
      <strong>{formatCents(request.data.availableCents, request.data.currency)}</strong>
    </section>
  )
}

/** A collection can show the person's own status; it is the only place debt appears. */
export function MyStatus({ payment, currency, timeZone }) {
  if (!payment) return null
  return (
    <div className={`my-status is-${payment.status}`}>
      <span className="label">Tu estado</span>
      <strong>{STATUS_TEXT[payment.status] ?? 'Pendiente'}</strong>
      {payment.status === PAYMENT_STATUS.PENDING && <span>{formatCents(payment.expectedCents, currency)}</span>}
      {payment.status === PAYMENT_STATUS.PARTIAL && (
        <>
          <span>{formatCents(payment.paidCents, currency)} de {formatCents(payment.expectedCents, currency)}</span>
          <span>Faltan {formatCents(payment.remainingCents, currency)}</span>
        </>
      )}
      {payment.status === PAYMENT_STATUS.PAID && payment.paidAt && <span>{formatLongDay(payment.paidAt, timeZone)}</span>}
    </div>
  )
}

function CollectionTotals({ collection }) {
  const { summary, currency } = collection
  if (!summary) return null
  const partial = summary.partial > 0 ? ` · ${summary.partial} ${summary.partial === 1 ? 'parcial' : 'parciales'}` : ''
  return (
    <div className="member-summary">
      <p><strong>{formatCents(summary.collectedCents, currency)}</strong> recaudados de {formatCents(summary.expectedCents, currency)}</p>
      <p>{summary.paid} de {summary.participants - summary.exempt} pagaron{partial}</p>
    </div>
  )
}

function MemberCollectionCard({ collection, timeZone }) {
  return (
    <article className="member-collection">
      <h3>{collection.title}</h3>
      <p className="collection-rate">{formatCents(collection.amountPerMemberCents, collection.currency)} por persona</p>
      <MyStatus payment={collection.myPayment} currency={collection.currency} timeZone={timeZone} />
      <CollectionTotals collection={collection} />
      <Link className="member-collection-link" to={`/aportes/${collection.id}`}>Ver detalles <ChevronRight aria-hidden="true" /></Link>
    </article>
  )
}

function MemberSaleCard({ sale }) {
  const { summary, currency } = sale
  return (
    <article className="member-collection member-sale">
      <div className="member-sale-heading">
        <h3>{sale.title}</h3>
        {!isSaleOpen(sale) && <span className="status-tag">Cerrada</span>}
      </div>
      {sale.tiers.length > 0 && (
        <ul className="sale-options">
          {sale.tiers.map((tier) => <li key={tier.id}><span>{tier.name}</span><strong>{formatCents(tier.unitAmountCents, currency)}</strong></li>)}
        </ul>
      )}
      <p className="member-sale-totals"><strong>{formatCents(summary.revenueCents, currency)}</strong> recaudados · {unitsSoldLabel(summary.unitsSold)}</p>
      <Link className="member-collection-link" to={`/aportes/ventas/${sale.id}`}>Ver detalles <ChevronRight aria-hidden="true" /></Link>
    </article>
  )
}

function CollectionsSection({ request, timeZone }) {
  if (request.status === 'loading' || request.status === 'error') {
    return (
      <section className="member-section">
        <h2 className="label">Hojas de cobro</h2>
        {request.status === 'loading' ? <p role="status">Cargando...</p> : <p role="alert">{adminErrorMessage(request.error)}</p>}
      </section>
    )
  }
  const open = request.data.filter((item) => item.status === 'open')
  const closed = request.data.filter((item) => item.status !== 'open')
  return (
    <>
      <section className="member-section" aria-labelledby="open-collections">
        <h2 id="open-collections" className="label">Hojas de cobro</h2>
        {!open.length && <p>No hay hojas abiertas.</p>}
        <div className="member-collection-list">
          {open.map((collection) => <MemberCollectionCard key={collection.id} collection={collection} timeZone={timeZone} />)}
        </div>
      </section>
      {closed.length > 0 && (
        <section className="member-section member-closed">
          <h2 className="label">Hojas cerradas</h2>
          <div className="box-list">
            {closed.map((collection) => <Link key={collection.id} className="box-link" to={`/aportes/${collection.id}`}>{collection.title}</Link>)}
          </div>
        </section>
      )}
    </>
  )
}

function SalesSection({ request }) {
  if (!request || isFeatureDisabled(request.error)) return null
  return (
    <section className="member-section" aria-labelledby="member-sales">
      <h2 id="member-sales" className="label">Entradas y ventas</h2>
      {request.status === 'loading' && <p role="status">Cargando...</p>}
      {request.status === 'error' && <p role="alert">{saleErrorMessage(request.error)}</p>}
      {request.status === 'success' && !request.data.length && <p>No hay ventas activas.</p>}
      {request.status === 'success' && request.data.length > 0 && (
        <div className="member-collection-list">{request.data.map((sale) => <MemberSaleCard key={sale.id} sale={sale} />)}</div>
      )}
    </section>
  )
}

/** "Aporte Día Familiar" and other published contributions stay separate from sales. */
function CourseContributions({ request }) {
  if (!request || request.status !== 'success' || !request.data.length) return null
  return (
    <section className="member-section member-contributions" aria-labelledby="course-contributions">
      <h2 id="course-contributions" className="label">Aportes del curso</h2>
      <div className="box-list">
        {request.data.map((item) => (
          <Link key={item.slug} className="box-link" to={`/transparencia/aportes/${encodeURIComponent(item.slug)}`}>{item.title}</Link>
        ))}
      </div>
    </section>
  )
}

export function ContributionsContent({ collectionsRequest, treasuryRequest, salesRequest, contributionsRequest, capabilities }) {
  const collections = capabilities.featureEnabled('collections')
  const transparency = capabilities.featureEnabled('transparency')
  if (!collections && !transparency) return <p role="status">{ADMIN_MESSAGES.featureDisabled}</p>
  return (
    <>
      {transparency && !isFeatureDisabled(treasuryRequest?.error) && <CourseAvailable request={treasuryRequest} />}
      {collections && <CollectionsSection request={collectionsRequest} timeZone={capabilities.timezone} />}
      {transparency && <SalesSection request={salesRequest} />}
      {transparency && <CourseContributions request={contributionsRequest} />}
    </>
  )
}

/** Published contribution sheets belong to the original (default) course only. */
const showsLegacyContributions = (courseId, capabilities, context) => Boolean(courseId)
  && capabilities.featureEnabled('transparency')
  && (!context?.defaultCourseId || courseId === context.defaultCourseId)

function legacyRedirect(search) {
  const id = new URLSearchParams(search).get('collection')
  return id && /^[0-9a-zA-Z-]{1,64}$/.test(id) ? `/aportes/${encodeURIComponent(id)}` : null
}

function ContributionsOverview() {
  const { active, capabilities, context } = useCampus()
  const courseId = active?.courseId
  const cacheKey = useCourseCacheKey()
  const transparency = Boolean(courseId) && capabilities.featureEnabled('transparency')
  const collections = Boolean(courseId) && capabilities.featureEnabled('collections')
  const legacy = showsLegacyContributions(courseId, capabilities, context)

  const collectionsRequest = useCachedRequest(`aportes:${cacheKey}`, (signal) => (collections ? getMemberCollections(courseId, signal) : Promise.resolve([])), [cacheKey, collections])
  const treasuryRequest = useCachedRequest(`aportes-treasury:${cacheKey}`, (signal) => (transparency ? getMemberTreasury(courseId, signal) : Promise.resolve(null)), [cacheKey, transparency])
  const salesRequest = useCachedRequest(`aportes-sales:${cacheKey}`, (signal) => (transparency ? getMemberSales(courseId, signal) : Promise.resolve([])), [cacheKey, transparency])
  const contributionsRequest = useCachedRequest(
    `aportes-legacy:${cacheKey}`,
    async (signal) => (legacy ? contributionSheets(await getContributions(signal)) : []),
    [cacheKey, legacy],
  )

  useEffect(() => { document.title = 'Aportes — eztram Campus' }, [])

  return (
    <main className="page aportes-page">
      <BackTo to="/inicio" />
      <h1>Aportes</h1>
      {active && <p className="admin-subtitle">{active.course.name}</p>}
      <ContributionsContent
        collectionsRequest={collectionsRequest}
        treasuryRequest={treasuryRequest}
        salesRequest={transparency ? salesRequest : null}
        contributionsRequest={legacy ? contributionsRequest : null}
        capabilities={capabilities}
      />
    </main>
  )
}

export function ContributionsPage() {
  const [search] = useSearchParams()
  const redirect = legacyRedirect(`?${search.toString()}`)
  return redirect ? <Navigate to={redirect} replace /> : <ContributionsOverview />
}

export function MemberCollectionBody({ collection, timeZone }) {
  return (
    <>
      <p className="collection-rate">{formatCents(collection.amountPerMemberCents, collection.currency)} por persona</p>
      {collection.status !== 'open' && <p className="status-banner">Hoja cerrada</p>}
      {collection.description && <p className="description">{collection.description}</p>}
      <MyStatus payment={collection.myPayment} currency={collection.currency} timeZone={timeZone} />
      <CollectionTotals collection={collection} />
      {collection.paid && collection.pending && (
        <div className="member-lists">
          <section>
            <h2 className="label">Pagaron</h2>
            {!collection.paid.length && <p>Nadie todavía.</p>}
            <ul>{collection.paid.map((item) => <li key={`${item.listNumber}-${item.name}`}><Check aria-hidden="true" />{item.name}</li>)}</ul>
          </section>
          {collection.partial?.length > 0 && (
            <section>
              <h2 className="label">Pago parcial</h2>
              <ul>
                {collection.partial.map((item) => (
                  <li key={`${item.listNumber}-${item.name}`} className="member-partial">
                    <Contrast aria-hidden="true" />
                    <span>{item.name}<small>{formatCents(item.paidCents, collection.currency)} de {formatCents(item.expectedCents, collection.currency)}</small></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2 className="label">Pendientes</h2>
            {!collection.pending.length && <p>Nadie pendiente.</p>}
            <ul>{collection.pending.map((item) => <li key={`${item.listNumber}-${item.name}`}><Circle aria-hidden="true" />{item.name}</li>)}</ul>
          </section>
        </div>
      )}
    </>
  )
}

export function MemberCollectionPage() {
  const { collectionId } = useParams()
  const { active, capabilities } = useCampus()
  const cacheKey = useCourseCacheKey()
  const request = useCachedRequest(`aporte:${cacheKey}:${collectionId}`, (signal) => getMemberCollection(active?.courseId, collectionId, signal), [cacheKey, collectionId])
  const gone = [403, 404].includes(request.error?.status)
  const collection = request.status === 'success' && !gone ? request.data : null

  useEffect(() => { document.title = `${collection?.title ?? 'Aportes'} — eztram Campus` }, [collection?.title])

  return (
    <main className="page aportes-page">
      <BackTo to="/aportes" />
      <h1>{collection?.title ?? 'Aportes'}</h1>
      {request.status === 'loading' && <p role="status">Cargando...</p>}
      {gone && <p role="status">Esta hoja ya no está disponible.</p>}
      {request.status === 'error' && !gone && <p role="alert">{adminErrorMessage(request.error)}</p>}
      {gone && <Link className="box-link" to="/aportes">Ver aportes</Link>}
      {collection && <MemberCollectionBody collection={collection} timeZone={capabilities.timezone} />}
    </main>
  )
}

export function MemberSaleBody({ sale }) {
  const { summary, currency } = sale
  return (
    <>
      {!isSaleOpen(sale) && <p className="status-banner">Venta cerrada</p>}
      {sale.description && <p className="description">{sale.description}</p>}
      <section className="member-sale-summary" aria-label="Resumen de la venta">
        <div><span className="label">Recaudado</span><strong>{formatCents(summary.revenueCents, currency)}</strong></div>
        <div><span className="label">Unidades vendidas</span><strong>{summary.unitsSold}</strong></div>
      </section>
      {sale.tiers.length > 0 && (
        <section className="member-section">
          <h2 className="label">Opciones</h2>
          <ul className="sale-options">
            {sale.tiers.map((tier) => <li key={tier.id}><span>{tier.name}</span><strong>{formatCents(tier.unitAmountCents, currency)}</strong></li>)}
          </ul>
        </section>
      )}
      {summary.breakdown.length > 0 && (
        <section className="member-section">
          <h2 className="label">Desglose</h2>
          <ul className="sale-breakdown">
            {summary.breakdown.map((item) => (
              <li key={item.tierId}>
                <span>{item.name}<small>{unitsSoldLabel(item.unitsSold)}</small></span>
                <strong>{formatCents(item.revenueCents, currency)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export function MemberSalePage() {
  const { saleId } = useParams()
  const { active } = useCampus()
  const cacheKey = useCourseCacheKey()
  const request = useCachedRequest(`aporte-sale:${cacheKey}:${saleId}`, (signal) => getMemberSale(active?.courseId, saleId, signal), [cacheKey, saleId])
  const gone = [403, 404].includes(request.error?.status)
  const sale = request.status === 'success' && !gone ? request.data : null

  useEffect(() => { document.title = `${sale?.title ?? 'Ventas'} — eztram Campus` }, [sale?.title])

  return (
    <main className="page aportes-page">
      <BackTo to="/aportes" />
      <h1>{sale?.title ?? 'Ventas'}</h1>
      {request.status === 'loading' && <p role="status">Cargando...</p>}
      {gone && <p role="status">{SALE_ERRORS.unavailable}</p>}
      {request.status === 'error' && !gone && <p role="alert">{saleErrorMessage(request.error)}</p>}
      {gone && <Link className="box-link" to="/aportes">Ver aportes</Link>}
      {sale && <MemberSaleBody sale={sale} />}
    </main>
  )
}
