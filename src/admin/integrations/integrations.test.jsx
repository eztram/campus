import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { normalizeSubjectOption } from '../assignments/model.js'
import { canOpenAdminModule, capabilitiesFor } from '../permissions.js'
import * as adminRequest from '../useAdminRequest.js'
import { integrationsApi } from './api.js'
import { GoogleClassroomCard, IntegrationCards, MappingForm } from './IntegrationsPage.jsx'
import { integrationError, mappingChange, mappingRows, pollIntegration, submitCredentials, syncMessage } from './model.js'

const respond = (data, status = 200) => new Response(JSON.stringify({ ok: true, data }), { status })

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('CVI administration', () => {
  it('shows real subject names instead of the shared presentation label in the mapping selector', () => {
    const data = [
      { id: 'electronica', name: 'ELO', display_name: 'Electrónica' },
      { id: 'matematicas', name: 'Matemáticas' },
    ].map(normalizeSubjectOption)
    vi.spyOn(adminRequest, 'useAdminRequest').mockReturnValue({ status: 'success', data })
    const html = renderToStaticMarkup(<MappingForm courseId="A"
      courses={[{ external_course_id: '17', full_name: 'Curso del CVI' }]} mappings={[]} />)
    expect(html).toContain('>No importar</option>')
    expect(html).toContain('<option value="electronica">ELO</option>')
    expect(html).toContain('<option value="matematicas">Matemáticas</option>')
  })

  it('uses effective admin permissions and requires explicit opt-in', () => {
    const permission = 'campus.integrations.view'
    const member = capabilitiesFor({ permissions: [permission], features: { external_integrations: true } })
    const viewer = capabilitiesFor({ adminPermissions: [permission] })
    expect(canOpenAdminModule(member, 'integraciones')).toBe(false)
    expect(canOpenAdminModule(viewer, 'integraciones')).toBe(true)
    expect(viewer.canAdmin('campus.integrations.manage')).toBe(false)
    expect(viewer.featureEnabled('external_integrations')).toBe(false)
    const html = renderToStaticMarkup(<IntegrationCards enabled={false} manage courseId="A" />)
    expect(html).toContain('no están habilitadas')
    expect(html).not.toMatch(/Conectar CVI|CVI · ITESA|Google Classroom/)
    const loading = renderToStaticMarkup(<IntegrationCards enabled manage courseId="A" />)
    expect(loading).toContain('Cargando conexión con CVI')
    expect(loading).not.toContain('No conectado')
  })

  it('renders Google Classroom as a placeholder with no interactive actions', () => {
    const html = renderToStaticMarkup(<GoogleClassroomCard />)
    expect(html).toContain('Próximamente')
    expect(html).not.toMatch(/<a\b|<button\b|<form\b/)
  })

  it.each([true, false])('submits credentials to the backend and clears the password field (success=%s)', async (success) => {
    const form = { elements: { username: { value: ' usuario ' }, password: { value: 'one-use-secret' } } }
    const dto = { integration: { id: 'I' }, site_info: { site_name: 'ITESA' }, external_courses: [{ external_course_id: '17' }] }
    const response = success ? respond(dto, 201) : new Response('{"ok":false,"error":"integration_invalid_credentials"}', { status: 422 })
    const fetch = vi.fn().mockResolvedValue(response)
    const setItem = vi.fn()
    const open = vi.fn()
    vi.stubGlobal('localStorage', { setItem })
    vi.stubGlobal('sessionStorage', { setItem })
    vi.stubGlobal('indexedDB', { open })
    vi.stubGlobal('fetch', fetch)
    const request = submitCredentials(form, integrationsApi('A').connect)
    if (success) await expect(request).resolves.toEqual(dto)
    else await expect(request).rejects.toMatchObject({ code: 'integration_invalid_credentials' })
    expect(form.elements.password.value).toBe('')
    expect(fetch).toHaveBeenCalledOnce()
    expect(fetch).toHaveBeenCalledWith('/api/campus-admin/courses/A/integrations/moodle/connect', expect.objectContaining({
      method: 'POST', cache: 'no-store', credentials: 'include',
      body: JSON.stringify({ username: 'usuario', password: 'one-use-secret', base_url: 'https://cvi.itesa.edu.do', display_name: 'CVI · ITESA' }),
    }))
    expect(setItem).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
  })

  it('scopes list and discovery to the selected course and saves only valid mapping fields', async () => {
    const courses = [{ external_course_id: '17', full_name: 'Encontrado en CVI' }]
    const fetch = vi.fn().mockResolvedValueOnce(respond([{ id: 'I-A' }])).mockResolvedValueOnce(respond([]))
      .mockResolvedValueOnce(respond(courses)).mockResolvedValueOnce(respond({ id: 'M' }, 201)).mockResolvedValueOnce(respond({ id: 'M' }))
    vi.stubGlobal('fetch', fetch)
    const api = integrationsApi('A / A')
    expect(await api.list()).toEqual([{ id: 'I-A' }])
    expect(await integrationsApi('B').list()).toEqual([])
    expect(await api.discover('I')).toEqual(courses)
    const [row] = mappingRows(courses, [])
    expect(row.name).toBe('Encontrado en CVI')
    expect(mappingChange(row, '')).toBeNull()
    await api.createMapping('I', mappingChange(row, 'S'))
    const [savedRow] = mappingRows([], [{ id: 'M', external_course_id: '17', external_course_name: 'Guardado', subject_id: 'S', enabled: true }])
    expect(savedRow.name).toBe('Guardado')
    expect(mappingChange(savedRow, 'S')).toBeNull()
    expect(mappingChange(savedRow, 'T')).toEqual({ subject_id: 'T', enabled: true })
    await api.updateMapping('I', 'M', mappingChange(savedRow, ''))
    expect(fetch.mock.calls.map(([url, { method, body }]) => [url, method, body && JSON.parse(body)])).toEqual([
      ['/api/campus-admin/courses/A%20%2F%20A/integrations', 'GET', undefined],
      ['/api/campus-admin/courses/B/integrations', 'GET', undefined],
      ['/api/campus-admin/courses/A%20%2F%20A/integrations/I/external-courses?classification=all', 'GET', undefined],
      ['/api/campus-admin/courses/A%20%2F%20A/integrations/I/mappings', 'POST', { external_course_id: '17', subject_id: 'S', enabled: true }],
      ['/api/campus-admin/courses/A%20%2F%20A/integrations/I/mappings/M', 'PATCH', { enabled: false }],
    ])
  })

  it('handles sync 200 including failed runs and sends an empty object on disconnect', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(respond({ status: 'success', integration: { status: 'connected' } }))
      .mockResolvedValueOnce(respond({ status: 'failed', error_code: 'integration_token_invalid', integration: { status: 'needs_reconnect' } }))
      .mockResolvedValueOnce(respond({ status: 'disconnected' }))
    vi.stubGlobal('fetch', fetch)
    const api = integrationsApi('A')
    expect(syncMessage(await api.sync('I'))).toBe('Sincronización completada.')
    const failed = await api.sync('I')
    expect(failed.integration.status).toBe('needs_reconnect')
    expect(syncMessage(failed)).toBe('Vuelve a conectar el CVI.')
    expect(await api.disconnect('I')).toEqual({ status: 'disconnected' })
    expect(fetch.mock.calls.map(([url, options]) => [url.split('/').at(-1), options.body])).toEqual([
      ['sync', '{}'], ['sync', '{}'], ['disconnect', '{}'],
    ])
  })

  it('polls sync 202 on the detail endpoint every 2.5s until ready', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn().mockResolvedValueOnce(respond({ status: 'running', integration: { status: 'syncing' } }, 202))
      .mockResolvedValueOnce(respond({ status: 'syncing' })).mockResolvedValueOnce(respond({ status: 'connected' }))
    vi.stubGlobal('fetch', fetch)
    const api = integrationsApi('A')
    expect((await api.sync('I')).status).toBe('running')
    const controller = new AbortController()
    const poll = pollIntegration((signal) => api.detail('I', signal), controller.signal)
    await vi.advanceTimersByTimeAsync(2499)
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2501)
    expect(await poll).toEqual({ status: 'connected' })
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(fetch.mock.calls[2][0]).toBe('/api/campus-admin/courses/A/integrations/I')
  })

  it('bounds polling and cancels it when changing course', async () => {
    vi.useFakeTimers()
    const load = vi.fn().mockResolvedValue({ status: 'syncing' })
    const controller = new AbortController()
    const timeout = expect(pollIntegration(load, controller.signal, { timeout: 6000 })).rejects.toMatchObject({ name: 'TimeoutError' })
    await vi.advanceTimersByTimeAsync(12000)
    await timeout
    expect(load).toHaveBeenCalledTimes(2)
    const cancelled = expect(pollIntegration(load, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    controller.abort()
    await cancelled
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('blocks every admin write and discovery while offline', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('navigator', { onLine: false })
    vi.stubGlobal('fetch', fetch)
    const api = integrationsApi('A')
    for (const request of [api.connect('user', 'secret'), api.createMapping('I', {}), api.updateMapping('I', 'M', {}), api.sync('I'), api.disconnect('I')]) {
      await expect(request).rejects.toMatchObject({ offline: true })
    }
    expect(() => api.discover('I')).toThrow('offline')
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each(['feature_disabled', 'scope_denied', 'integration_needs_reconnect', 'integration_already_syncing', 'integration_mapping_invalid'])('shows human copy for %s', (code) => {
    expect(integrationError({ code, status: 403 })).not.toContain(code)
  })
})
