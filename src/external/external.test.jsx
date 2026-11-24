import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import AssignmentCard from '../academic/AssignmentCard.jsx'
import { activitiesForDate } from '../academic/data.js'
import { externalResource, loadExternal } from './api.js'
import { CviAssignmentDetail, CviMaterialList } from './CviContent.jsx'
import { assignmentHref, assignmentKey, assignmentsInView, externalItem, externalUrl, mergeAssignments, mergeCalendar, upcomingWithExternal } from './content.js'

const assignmentDto = (values = {}) => ({
  id: 'same-id', kind: 'external_assignment', provider: 'moodle', status: 'active', title: 'Tarea de CVI',
  due_at: '2026-11-29T18:00:00.000Z', subject_id: 'subject-a', subject_name: 'Electrónica',
  description_text: 'Descripción compartida', description_html: '<script>private()</script>',
  source_url: 'https://cvi.itesa.edu.do/mod/assign/view.php?id=87', ...values,
})
const materialDto = (values = {}) => ({
  ...assignmentDto(), id: 'material-1', kind: 'external_material', type: 'folder', title: 'Guías del taller',
  source_url: null, url: null, ...values,
})
const eventDto = (values = {}) => ({
  ...assignmentDto(), kind: 'external_event', title: 'Jornada del CVI',
  starts_at: '2026-11-28T10:00:00.000Z', ends_at: '2026-11-29T22:00:00.000Z', ...values,
})

function memoryCache() {
  const data = new Map()
  const key = (scope, resource) => JSON.stringify([...scope, resource])
  return {
    data,
    read: vi.fn(async (scope, resource) => data.get(key(scope, resource)) ?? null),
    write: vi.fn(async (scope, resource, items) => data.set(key(scope, resource), items)),
    remove: vi.fn(async (scope, resource) => data.delete(key(scope, resource))),
    findAssignment: vi.fn(async (scope, id) => {
      for (const [entryKey, items] of data) {
        const [user, course, resource] = JSON.parse(entryKey)
        if (user === scope[0] && course === scope[1] && resource.startsWith('assignments?')) {
          const match = items.find((item) => item.id === id)
          if (match) return match
        }
      }
      return null
    }),
    clear: vi.fn(async (scope) => {
      for (const entryKey of data.keys()) {
        if (JSON.parse(entryKey).slice(0, 2).every((value, index) => value === scope[index])) data.delete(entryKey)
      }
    }),
  }
}

describe('CVI member content', () => {
  it('merges native and external assignments by deadline with distinct identities and links', () => {
    const native = { id: 'same-id', title: 'Tarea de Campus', due_at: '2026-12-01T12:00:00.000Z' }
    const external = externalItem(assignmentDto())
    const undated = externalItem(assignmentDto({ id: 'undated', due_at: null }))
    const merged = mergeAssignments([native], [undated, external, external])
    expect(merged).toEqual([external, native, undated])
    expect(merged.map(assignmentKey)).toEqual(['external:same-id', 'native:same-id', 'external:undated'])
    expect(merged.map(assignmentHref)).toEqual(['/asignaciones/cvi/same-id', '/asignaciones/same-id', '/asignaciones/cvi/undated'])
  })

  it('applies dates and the mapped subject without inferring personal progress', () => {
    const upcoming = externalItem(assignmentDto())
    const undated = externalItem(assignmentDto({ id: 'undated', due_at: null }))
    const overdue = externalItem(assignmentDto({ id: 'earlier', due_at: '2026-11-22T13:00:00Z' }))
    const now = new Date('2026-11-23T12:00:00Z')
    const all = [upcoming, undated, overdue]
    expect(assignmentsInView(all, 'pending', {}, now)).toEqual([upcoming, undated])
    expect(assignmentsInView(all, 'overdue', {}, now)).toEqual([overdue])
    expect(assignmentsInView(all, 'completed', {}, now)).toEqual([])
    expect(assignmentsInView(all, 'pending', { subjectId: 'other' }, now)).toEqual([])
    expect(assignmentsInView(all, 'pending', { from: '2026-11-29', to: '2026-11-29' }, now)).toEqual([upcoming])
  })

  it('shows the CVI badge and safe details without personal or native controls', () => {
    const assignment = externalItem(assignmentDto({ description_text: '<img src=x onerror=alert(1)>' }))
    const html = renderToStaticMarkup(<MemoryRouter>
      <AssignmentCard assignment={assignment} showProgress personalProgress={{ completed: true }} showStatus />
      <CviAssignmentDetail assignment={assignment} />
    </MemoryRouter>)
    expect(html).toContain('CVI · Moodle')
    expect(html).toContain('href="/asignaciones/cvi/same-id"')
    expect(html).toContain('href="/materias/subject-a"')
    expect(html).toContain('Abrir en CVI')
    expect(html).toContain('&lt;img')
    expect(html).not.toMatch(/<img|<script|<input|Realizada|Editar|Eliminar/)
  })

  it('merges only future external deadlines into Home in chronological order', () => {
    const now = new Date('2026-11-23T12:00:00Z')
    const native = { id: 'same-id', due_at: '2026-11-30T00:00:00Z' }
    const upcoming = externalItem(assignmentDto())
    const expired = externalItem(assignmentDto({ id: 'earlier', due_at: '2026-11-22T13:00:00Z' }))
    const undated = externalItem(assignmentDto({ id: 'undated', due_at: null }))
    expect(upcomingWithExternal([native], [upcoming, expired, undated, upcoming], now)).toEqual([upcoming, native])
  })

  it('combines one CVI deadline and the shared event with the native calendar', () => {
    const native = [{ kind: 'assignment', assignment: { id: 'same-id', title: 'Campus', due_at: '2026-11-29T21:00:00Z' } }]
    const external = externalItem(assignmentDto())
    const undated = externalItem(assignmentDto({ id: 'undated', due_at: null }))
    const event = externalItem(eventDto())
    const activities = mergeCalendar(native, [external, external, undated], [event, event])
    expect(activities.map(({ key }) => key)).toEqual(['external:event:same-id', 'external:same-id', 'native:assignment:same-id:0'])
    expect(activitiesForDate(activities, '2026-11-29')).toHaveLength(3)
    expect(activitiesForDate(activities, '2026-11-28')).toHaveLength(1)
    expect(activitiesForDate(activities, '1969-12-31')).toHaveLength(0)
  })

  it('renders material types and safe open actions when present', () => {
    const materials = [externalItem(materialDto()), externalItem(materialDto({
      id: 'material-2', type: 'book', title: 'Manual', url: 'https://cvi.itesa.edu.do/mod/book/view.php?id=99',
    }))]
    const html = renderToStaticMarkup(<CviMaterialList materials={materials} />)
    expect(html).toContain('Carpeta · CVI')
    expect(html).toContain('Libro · CVI')
    expect(html.match(/Abrir en CVI/g)).toHaveLength(1)
    expect(html).not.toContain('download')
    expect(renderToStaticMarkup(<CviMaterialList materials={[]} />)).toContain('No hay materiales del CVI')
  })

  it.each(['javascript:alert(1)', 'https://user:pass@cvi.itesa.edu.do/', 'https://cvi.itesa.edu.do/?WSToken=secret', 'https://cvi.itesa.edu.do/#access_token=secret'])('rejects unsafe links %s', (url) => {
    expect(externalUrl(url)).toBeNull()
  })
})

describe('CVI offline reads', () => {
  const scopeA = ['user-1', 'course-a']
  const scopeB = ['user-1', 'course-b']

  it.each([
    ['assignments', assignmentDto], ['materials', materialDto], ['events', eventDto],
  ])('isolates %s per user and active course while offline', async (kind, dto) => {
    const cache = memoryCache()
    const resource = externalResource(kind)
    const fetch = vi.fn().mockResolvedValueOnce([dto({ token: 'secret', source_url: 'https://cvi.itesa.edu.do/?token=secret' })]).mockResolvedValueOnce([])
    const expected = [externalItem(dto({ source_url: null }))]
    expect(await loadExternal(scopeA, resource, { cache, fetch })).toMatchObject({ data: expected, cached: false })
    expect(await loadExternal(scopeB, resource, { cache, fetch })).toMatchObject({ data: [], cached: false })
    expect(await loadExternal(scopeA, resource, { cache, fetch, online: false })).toMatchObject({ data: expected, cached: true })
    expect(await loadExternal(scopeB, resource, { cache, fetch, online: false })).toMatchObject({ data: [], cached: true })
    expect(await loadExternal(['user-2', 'course-a'], resource, { cache, fetch, online: false })).toMatchObject({ data: null, cached: true })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls.map(([path]) => path)).toEqual([
      `/api/account/courses/course-a/external/${kind}?limit=200`, `/api/account/courses/course-b/external/${kind}?limit=200`,
    ])
    expect(JSON.stringify([...cache.data])).not.toMatch(/token|secret|description_html/)
  })

  it('uses cached assignment details offline and discards them after a 404', async () => {
    const cache = memoryCache()
    const id = 'abc/id'
    const list = externalResource('assignments', { from: '2026-11-01T04:00:00.000Z' })
    const detail = externalResource('assignments', { id })
    const fetch = vi.fn().mockResolvedValueOnce([assignmentDto({ id })])
      .mockRejectedValueOnce(Object.assign(new Error(), { status: 404 }))
    await loadExternal(scopeA, list, { cache, fetch })
    expect((await loadExternal(scopeA, detail, { cache, fetch, online: false })).data.id).toBe(id)
    await expect(loadExternal(scopeA, detail, { cache, fetch })).rejects.toMatchObject({ status: 404 })
    expect((await loadExternal(scopeA, detail, { cache, fetch, online: false })).data).toBeNull()
    expect(fetch.mock.calls[1][0]).toMatch(/\/assignments\/abc%2Fid$/)
  })

  it('falls back on network failure and clears cached course content when access is refused', async () => {
    const cache = memoryCache()
    const resource = externalResource('assignments')
    const networkError = new TypeError('network failed')
    const fetch = vi.fn().mockResolvedValueOnce([assignmentDto()]).mockRejectedValueOnce(networkError)
      .mockRejectedValueOnce(Object.assign(new Error(), { status: 403, code: 'feature_disabled' }))
    await loadExternal(scopeA, resource, { cache, fetch })
    expect(await loadExternal(scopeA, resource, { cache, fetch })).toMatchObject({ cached: true, error: networkError })
    await expect(loadExternal(scopeA, resource, { cache, fetch })).rejects.toMatchObject({ code: 'feature_disabled' })
    expect(await loadExternal(scopeA, resource, { cache, fetch, online: false })).toMatchObject({ data: null })
  })

  it('avoids caching an abandoned response when switching courses', async () => {
    const cache = memoryCache()
    const resource = externalResource('assignments')
    const controller = new AbortController()
    const fetch = vi.fn(async () => {
      controller.abort()
      return [assignmentDto()]
    })
    await loadExternal(scopeA, resource, { cache, fetch, signal: controller.signal })
    expect(cache.write).not.toHaveBeenCalled()
  })
})
