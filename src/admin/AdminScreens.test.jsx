import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AdminHome } from './AdminHomePage.jsx'
import { AdminShell } from './AdminLayout.jsx'
import { treasuryPermissions } from './permissions.js'
import { TREASURER, campusWith, rawCollection, rawMembership } from './testFixtures.js'
import { CollectionBody, PaymentSheet, actionLabel } from './treasury/CollectionPage.jsx'
import { normalizeCollection, normalizeTreasury } from './treasury/model.js'
import { TreasuryContent, publishedStatementCourse } from './treasury/TreasuryPage.jsx'

const render = (element) => renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>)
const treasurer = () => campusWith([rawMembership({ adminPermissions: TREASURER })])

describe('admin shell', () => {
  it('blocks administration offline but explains the rest of Campus still works', () => {
    const html = render(<AdminShell campus={treasurer()} online={false}><p>child</p></AdminShell>)
    expect(html).toContain('Necesitas conexión para administrar Campus.')
    expect(html).toContain('El resto de Campus sigue disponible')
    expect(html).not.toContain('child')
  })

  it('denies members without admin modules', () => {
    const html = render(<AdminShell campus={campusWith([rawMembership()])} online><p>child</p></AdminShell>)
    expect(html).toContain('No tienes acceso a esta sección.')
    expect(html).not.toContain('child')
  })

  it('shows the course header and only permitted modules in the sidebar', () => {
    const html = render(<AdminShell campus={treasurer()} online><p>child</p></AdminShell>)
    expect(html).toContain('admin-header')
    expect(html).toContain('5to A')
    expect(html).toContain('href="/administrar/tesoreria"')
    expect(html).not.toContain('href="/administrar/acceso"')
    expect(html).toContain('child')
  })
})

describe('admin home', () => {
  it('shows course, subtitle and modules without a course switch for a single course', () => {
    const html = render(<AdminHome campus={treasurer()} onSwitchCourse={() => {}} />)
    expect(html).toContain('<h1 id="admin-home-title">5to A</h1>')
    expect(html).toContain('Electrónica · ITESA')
    expect(html).toContain('Tesorería')
    expect(html).not.toContain('admin-course-switch')
    expect(html).not.toContain('Actividad reciente')
  })

  it('offers a course switch when several courses are administrable', () => {
    const campus = campusWith([
      rawMembership({ courseId: 'a', name: '5to A', adminPermissions: TREASURER }),
      rawMembership({ courseId: 'b', name: '5to B', adminPermissions: ['campus.settings.view'] }),
    ])
    const html = render(<AdminHome campus={campus} onSwitchCourse={() => {}} />)
    expect(html).toContain('admin-course-switch')
    expect(html).toContain('5to B')
  })
})

const treasuryRequest = {
  status: 'success',
  data: normalizeTreasury({
    currency: 'DOP',
    received_total_cents: 900000,
    spent_total_cents: 150000,
    available_cents: 750000,
    open_collections: [rawCollection()],
  }),
}
const salesRequest = { status: 'success', data: [] }

function permissionsFor(adminPermissions, features) {
  return treasuryPermissions(campusWith([rawMembership({ adminPermissions, features })]).capabilities)
}

describe('treasury page', () => {
  it('renders totals, sheets, sales and movements for a treasurer', () => {
    const html = render(
      <TreasuryContent
        request={treasuryRequest}
        permissions={permissionsFor(TREASURER)}
        sales={{ request: salesRequest }}
      />,
    )
    expect(html).toContain('Disponible')
    expect(html).toMatch(/7,500/)
    expect(html).toContain('Recaudado')
    expect(html).toContain('Gastado')
    expect(html).toContain('Hojas de cobro')
    expect(html).toContain('Aguinaldo')
    expect(html).toContain('1 pagaron · 1 parcial · 1 pendientes')
    expect(html).toContain('href="/administrar/tesoreria/col-1"')
    expect(html).toContain('Nueva hoja')
    expect(html).toContain('Ventas')
    expect(html).toContain('No hay ventas.')
    expect(html).toContain('Movimientos')
    expect(html).toContain('href="/administrar/tesoreria/gasto"')
    expect(html).toContain('href="/administrar/tesoreria/aporte"')
  })

  it('is read-only for view-only permissions', () => {
    const html = render(
      <TreasuryContent
        request={treasuryRequest}
        permissions={permissionsFor(['campus.collections.view', 'campus.transparency.view', 'campus.sales.view'])}
        sales={{ request: salesRequest }}
      />,
    )
    expect(html).toContain('Aguinaldo')
    expect(html).not.toContain('Nueva hoja')
    expect(html).not.toContain('Nueva venta')
    expect(html).toContain('Movimientos')
    expect(html).not.toContain('Registrar gasto')
    expect(html).not.toContain('Registrar aporte')
  })

  it('lists recorded expenses with amount, date, origin and receipt', () => {
    const expensesRequest = {
      status: 'success',
      data: {
        summary: {},
        sources: [],
        expenses: [
          { id: 'e1', title: 'Cartulinas', amount: 350, spent_at: '2026-11-20', fund_source: { name: 'Aguinaldo' }, receipt: '/media/r1.pdf' },
          { id: 'e2', title: 'Transporte', amount: 1200, spent_at: '2026-11-21', fund_source: null },
        ],
      },
    }
    const html = render(
      <TreasuryContent request={treasuryRequest} permissions={permissionsFor(TREASURER)} expensesRequest={expensesRequest} />,
    )
    expect(html).toContain('Gastos registrados')
    expect(html).toContain('Cartulinas')
    expect(html).toContain('RD$ 350')
    expect(html).toContain('De: Aguinaldo')
    expect(html).toContain('De: No especificado')
    expect(html).toContain('href="/media/r1.pdf"')
    expect(html).toContain('href="/transparencia/gastos"')
  })

  it('only shows the published expense statement for the default course', () => {
    const context = { defaultCourseId: 'course-a' }
    expect(publishedStatementCourse('course-a', context)).toBe(true)
    expect(publishedStatementCourse('course-b', context)).toBe(false)
    expect(publishedStatementCourse('course-b', { defaultCourseId: null })).toBe(true)
    expect(publishedStatementCourse(null, context)).toBe(false)
    const otherCourse = render(<TreasuryContent request={treasuryRequest} permissions={permissionsFor(TREASURER)} expensesRequest={null} />)
    expect(otherCourse).toContain('Registrar gasto')
    expect(otherCourse).not.toContain('Gastos registrados')
  })

  it('explains when no expenses exist', () => {
    const html = render(
      <TreasuryContent
        request={treasuryRequest}
        permissions={permissionsFor(TREASURER)}
        expensesRequest={{ status: 'success', data: { expenses: [] } }}
      />,
    )
    expect(html).toContain('No hay gastos registrados.')
  })

  it('hides new-sale while offline', () => {
    const html = render(
      <TreasuryContent request={treasuryRequest} permissions={permissionsFor(TREASURER)} sales={{ request: salesRequest }} online={false} />,
    )
    expect(html).not.toContain('Nueva venta')
  })
})

describe('collection sheet', () => {
  const baseProps = {
    timeZone: 'America/Santo_Domingo',
    query: '',
    filter: 'all',
    keep: new Set(),
    busy: {},
    rowErrors: {},
    onQuery: () => {},
    onFilter: () => {},
    onPay: () => {},
    onOpen: () => {},
    onEdit: () => {},
  }

  it('lists participants with quick pay only for pending rows', () => {
    const html = render(
      <CollectionBody {...baseProps} collection={normalizeCollection(rawCollection())} permissions={permissionsFor(TREASURER)} />,
    )
    expect(html).toContain('01 · Ana Pérez')
    expect(html).toContain('12 · Luis Gómez')
    expect(html).toContain('Marcar a Luis Gómez como pagado')
    expect(html).toContain('<button type="button" class="payment-main"')
    expect(html).not.toContain('Marcar a Ana Pérez como pagado')
    expect(html).toContain('Parciales')
    expect(html).toContain('Editar hoja')
    expect(html).toContain('Fecha límite: 1 de diciembre')
  })

  it('is read-only when the sheet is closed', () => {
    const html = render(
      <CollectionBody
        {...baseProps}
        collection={normalizeCollection(rawCollection({ status: 'closed' }))}
        permissions={permissionsFor(TREASURER)}
      />,
    )
    expect(html).toContain('Hoja cerrada')
    expect(html).not.toContain('pay-button')
    expect(html).not.toContain('<button type="button" class="payment-main"')
    expect(html).toContain('<div class="payment-main">')
  })

  it('offers the right payment actions per status', () => {
    expect(actionLabel('pending', 'paid')).toBe('Pagó')
    expect(actionLabel('partial', 'paid')).toBe('Completar pago')
    const payment = normalizeCollection(rawCollection()).payments[1]
    const html = renderToStaticMarkup(
      <PaymentSheet payment={payment} currency="DOP" timeZone="America/Santo_Domingo" busy={false} onAction={() => {}} onAmount={() => {}} onPartial={() => {}} onClose={() => {}} />,
    )
    expect(html).toContain('Pago parcial')
    expect(html).toContain('Completar pago')
    expect(html).toContain('Actualizar pago parcial')
    expect(html).toContain('Marcar pendiente')
    expect(html).not.toContain('Cambiar monto esperado')
  })
})
