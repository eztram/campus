import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LOGOUT_MESSAGES, secureLogout } from '../account/logout.js'
import { logoutAccount } from '../account/api.js'
import { navigationItems } from '../components/BottomNav.jsx'
import { DeviceNotifications, LogoutBlock } from '../pages/AccountPage.jsx'
import { devicePayload, linkPushToAccount, needsRelink } from '../push-link.js'
import { campusWith, rawCollection, rawMembership } from '../admin/testFixtures.js'
import { normalizeMemberCollection, normalizeMemberReply, normalizeMemberSale } from './api.js'
import { AssistantView, ASSISTANT_SUGGESTIONS } from './AssistantPage.jsx'
import { ContributionsContent, MemberCollectionBody, MemberSaleBody, MyStatus } from './ContributionsPages.jsx'

const render = (element) => renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>)
const capabilities = (features = {}, ai = {}) => campusWith([rawMembership({ features, ai })]).capabilities

describe('secure logout', () => {
  it('blocks logout offline without clearing the session', async () => {
    const clearLocal = vi.fn()
    const request = vi.fn()
    expect(await secureLogout({ clearLocal, deps: { online: false, request } })).toEqual({ ok: false, message: LOGOUT_MESSAGES.offline })
    expect(request).not.toHaveBeenCalled()
    expect(clearLocal).not.toHaveBeenCalled()
  })

  it('sends this device endpoint and never unsubscribes', async () => {
    const clearLocal = vi.fn()
    const request = vi.fn().mockResolvedValue({})
    const unsubscribe = vi.fn()
    const payload = () => devicePayload({ getSubscription: async () => ({ endpoint: 'https://push/1', unsubscribe }) })
    expect(await secureLogout({ clearLocal, deps: { online: true, request, devicePayload: payload } })).toEqual({ ok: true })
    expect(request).toHaveBeenCalledWith({ endpoint: 'https://push/1' })
    expect(unsubscribe).not.toHaveBeenCalled()
    expect(clearLocal).toHaveBeenCalledTimes(1)
  })

  it('treats an expired session as logged out but keeps the session on server errors', async () => {
    const clearLocal = vi.fn()
    const expired = vi.fn().mockRejectedValue({ status: 401 })
    expect(await secureLogout({ clearLocal, deps: { online: true, request: expired, devicePayload: async () => null } })).toEqual({ ok: true })
    const failing = vi.fn().mockRejectedValue({ status: 500 })
    const second = vi.fn()
    expect(await secureLogout({ clearLocal: second, deps: { online: true, request: failing, devicePayload: async () => null } }))
      .toEqual({ ok: false, message: LOGOUT_MESSAGES.failed })
    expect(second).not.toHaveBeenCalled()
  })

  it('falls back to the stored subscription id', async () => {
    expect(await devicePayload({ getSubscription: async () => null, readManagement: () => ({ id: 'sub-1', token: 't' }) }))
      .toEqual({ subscription_id: 'sub-1' })
    expect(await devicePayload({ getSubscription: async () => null, readManagement: () => null })).toBeNull()
  })

  it('posts the device to /auth/logout', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await logoutAccount({ endpoint: 'https://push/1' })
    expect(fetchMock.mock.calls[0][0]).toBe('/auth/logout')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ endpoint: 'https://push/1' })
    vi.unstubAllGlobals()
  })

  it('shows the logout error', () => {
    expect(renderToStaticMarkup(<LogoutBlock busy={false} message={LOGOUT_MESSAGES.offline} />)).toContain(LOGOUT_MESSAGES.offline)
    expect(renderToStaticMarkup(<LogoutBlock busy message="" />)).toContain('Cerrando sesión…')
  })
})

describe('push linking', () => {
  const subscription = { endpoint: 'https://push/1', toJSON: () => ({ endpoint: 'https://push/1' }) }
  const base = (overrides = {}) => ({
    permission: 'granted',
    getSubscription: async () => subscription,
    readManagement: () => null,
    writeManagement: vi.fn(),
    getRemote: vi.fn(),
    register: vi.fn().mockResolvedValue({ id: 'sub-1', management_token: 'tok' }),
    linkAccount: vi.fn().mockResolvedValue(null),
    readRecord: () => null,
    writeRecord: vi.fn(),
    now: () => 1_000,
    ...overrides,
  })

  it('does nothing without permission or subscription', async () => {
    expect(await linkPushToAccount({ userId: 'u1', deps: base({ permission: 'default' }) })).toEqual({ status: 'not-granted' })
    expect(await linkPushToAccount({ userId: 'u1', deps: base({ getSubscription: async () => null }) })).toEqual({ status: 'no-subscription' })
  })

  it('registers once and remembers the link', async () => {
    const deps = base()
    expect(await linkPushToAccount({ userId: 'u1', deps })).toEqual({ status: 'linked' })
    expect(deps.register).toHaveBeenCalledTimes(1)
    expect(deps.writeManagement).toHaveBeenCalledWith({ id: 'sub-1', token: 'tok' })
    expect(deps.writeRecord).toHaveBeenCalledWith({ userId: 'u1', endpoint: 'https://push/1', at: 1_000 })
    expect(deps.linkAccount).toHaveBeenCalledWith({ endpoint: 'https://push/1' })
  })

  it('reuses an existing subscription instead of duplicating it', async () => {
    const deps = base({ readManagement: () => ({ id: 'sub-1', token: 'tok' }), getRemote: vi.fn().mockResolvedValue({}) })
    expect(await linkPushToAccount({ userId: 'u1', deps })).toEqual({ status: 'linked' })
    expect(deps.register).not.toHaveBeenCalled()
    expect(deps.linkAccount).toHaveBeenCalledTimes(1)
  })

  it('syncs the account on login even when the device link is fresh', async () => {
    const fresh = () => ({ userId: 'u1', endpoint: 'https://push/1', at: 900 })
    const cached = base({ readRecord: fresh })
    expect(await linkPushToAccount({ userId: 'u1', deps: cached })).toEqual({ status: 'linked', cached: true })
    expect(cached.linkAccount).not.toHaveBeenCalled()
    const login = base({ readRecord: fresh, readManagement: () => ({ id: 'sub-1', token: 'tok' }), getRemote: vi.fn().mockResolvedValue({}) })
    expect(await linkPushToAccount({ userId: 'u1', force: true, deps: login })).toEqual({ status: 'linked' })
    expect(login.linkAccount).toHaveBeenCalledTimes(1)
    expect(login.register).not.toHaveBeenCalled()
  })

  it('retries later when the account sync fails', async () => {
    const deps = base({ linkAccount: vi.fn().mockRejectedValue({ status: 500 }) })
    expect(await linkPushToAccount({ userId: 'u1', deps })).toEqual({ status: 'error' })
    expect(deps.writeRecord).not.toHaveBeenCalled()
  })

  it('re-registers only when the backend forgot the subscription', async () => {
    const forgot = base({ readManagement: () => ({ id: 'old', token: 'x' }), getRemote: vi.fn().mockRejectedValue({ status: 404 }) })
    expect(await linkPushToAccount({ userId: 'u1', deps: forgot })).toEqual({ status: 'linked' })
    expect(forgot.register).toHaveBeenCalledTimes(1)
    const down = base({ readManagement: () => ({ id: 'old', token: 'x' }), getRemote: vi.fn().mockRejectedValue({ status: 500 }) })
    expect(await linkPushToAccount({ userId: 'u1', deps: down })).toEqual({ status: 'error' })
    expect(down.register).not.toHaveBeenCalled()
  })

  it('relinks when the account or endpoint changes, or after 12 hours', () => {
    const record = { userId: 'u1', endpoint: 'e', at: 0 }
    expect(needsRelink(record, { userId: 'u1', endpoint: 'e', now: 1000 })).toBe(false)
    expect(needsRelink(record, { userId: 'u2', endpoint: 'e', now: 1000 })).toBe(true)
    expect(needsRelink(record, { userId: 'u1', endpoint: 'f', now: 1000 })).toBe(true)
    expect(needsRelink(record, { userId: 'u1', endpoint: 'e', now: 13 * 3_600_000 })).toBe(true)
  })

  it('shows ACTIVO, NO CONFIGURADO and BLOQUEADO states', () => {
    expect(render(<DeviceNotifications push="active" link="linked" />)).toContain('Tus notificaciones están vinculadas a tu cuenta.')
    expect(render(<DeviceNotifications push="inactive" />)).toContain('No configurado')
    expect(render(<DeviceNotifications push="denied" />)).toContain('Notificaciones bloqueadas')
    expect(render(<DeviceNotifications push="checking" />)).toBe('')
  })
})

describe('member contributions', () => {
  const memberCollection = (overrides = {}) => normalizeMemberCollection({
    ...rawCollection(),
    my_payment: { status: 'partial', expected_amount_cents: 2000, paid_amount_cents: 500, remaining_amount_cents: 1500, paid_at: null },
    paid: null,
    pending: null,
    partial: null,
    ...overrides,
  })
  const request = (data) => ({ status: 'success', data })

  it('orders available, sheets, sales and contributions', () => {
    const html = render(
      <ContributionsContent
        collectionsRequest={request([memberCollection()])}
        treasuryRequest={request({ availableCents: 750000, currency: 'DOP' })}
        salesRequest={request([])}
        contributionsRequest={request([{ slug: 'dia-familiar', title: 'Aporte Día Familiar' }])}
        capabilities={capabilities()}
      />,
    )
    const order = ['Disponible del curso', 'Hojas de cobro', 'Entradas y ventas', 'Aportes del curso'].map((text) => html.indexOf(text))
    expect(order.every((index) => index >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(html).toContain('Tu estado')
    expect(html).toContain('Faltan')
    expect(html).toContain('href="/transparencia/aportes/dia-familiar"')
  })

  it('explains when both money features are off', () => {
    const html = render(<ContributionsContent capabilities={capabilities({ collections: false, transparency: false })} />)
    expect(html).toContain('Esta función no está habilitada para este curso.')
  })

  it('never shows debt for a sale', () => {
    const sale = normalizeMemberSale({
      id: 's1', title: 'Entradas Día Familiar', currency: 'DOP', status: 'open',
      tiers: [{ id: 't1', name: 'Adulto', unit_amount_cents: 30000 }],
      summary: { revenue_total_cents: 90000, units_sold: 3, breakdown: [] },
    })
    const html = render(<MemberSaleBody sale={sale} />)
    expect(html).toContain('Recaudado')
    expect(html).not.toContain('Tu estado')
    expect(html).not.toContain('Pendiente')
  })

  it('shows lists only when the sheet visibility returns them', () => {
    const summaryOnly = render(<MemberCollectionBody collection={memberCollection()} timeZone="America/Santo_Domingo" />)
    expect(summaryOnly).not.toContain('Pagaron')
    const full = render(
      <MemberCollectionBody
        collection={memberCollection({ paid: [{ list_number: 1, name: 'Ana' }], pending: [], partial: [] })}
        timeZone="America/Santo_Domingo"
      />,
    )
    expect(full).toContain('Pagaron')
    expect(full).toContain('Nadie pendiente.')
  })

  it('renders my status for each payment state', () => {
    expect(renderToStaticMarkup(<MyStatus payment={{ status: 'exempt' }} currency="DOP" />)).toContain('Exento')
    expect(renderToStaticMarkup(<MyStatus payment={null} currency="DOP" />)).toBe('')
  })
})

describe('assistant and navigation', () => {
  it('replaces Estudiantes with Asistente only when member AI is on', () => {
    expect(navigationItems(capabilities()).map((item) => item[1])).toEqual(['Inicio', 'Horario', 'Tareas', 'Estudiantes', 'Cuenta'])
    const withAI = navigationItems(capabilities({}, { member: true }))
    expect(withAI.map((item) => item[1])).toEqual(['Inicio', 'Horario', 'Tareas', 'Asistente', 'Cuenta'])
    expect(withAI).toHaveLength(5)
  })

  it('normalizes replies with overdue items and suggestions', () => {
    const reply = normalizeMemberReply({ message: 'Hola', data: { overdue: [{ id: 'a1', title: 'X', due_at: null, subject: { short_name: 'FIS' } }] }, suggestions: ['¿Y mañana?'] })
    expect(reply.overdue[0]).toEqual({ id: 'a1', title: 'X', dueAt: null, subject: 'FIS' })
  })

  it('offers suggestions first and disables asking offline', () => {
    const props = { messages: [], draft: '', sending: false, blocked: false, onDraft: () => {}, onAsk: () => {} }
    const online = render(<AssistantView {...props} online />)
    expect(online).toContain(ASSISTANT_SUGGESTIONS[0])
    const offline = render(<AssistantView {...props} online={false} />)
    expect(offline).toContain('Necesitas conexión para usar el asistente.')
  })
})
