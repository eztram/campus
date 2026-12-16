import { addDays, dateKey } from '../../src/academic/dates.js'

// Solo se carga con npm run demo. El alumno, el curso y los datos son ficticios.
const students = ['Alba Peña', 'Diego Soto', 'Luna Reyes', 'Mateo Cruz', 'Nora Díaz']
  .map((name, index) => ({ name, list_number: index + 1 }))
const user = { ...students[2], id: 'demo', email: 'luna@example.org' }
const context = {
  default_course_id: 'demo',
  memberships: [{
    organization: { id: 'escuela', name: 'Escuela Horizonte', short_name: 'Horizonte', timezone: 'America/Santo_Domingo' },
    course: { id: 'demo', name: '5.º A · Electrónica', code: '5A' },
    membership: { kind: 'student', is_student: true, student_id: user.id, list_number: user.list_number },
    permissions: ['campus.view'],
    features: { collections: false, transparency: false },
  }],
}
const subjects = ['Física', 'Electrónica', 'Matemática', 'Lengua Española']
  .map((name, index) => ({ id: String(index + 1), name }))
const schedule = [
  ['08:00', '08:50', 0, 'Aula 12'],
  ['08:50', '10:20', 1, 'Laboratorio 2'],
  ['10:20', '10:45', null, 'Patio'],
  ['10:45', '11:35', 2, 'Aula 12'],
  ['11:35', '12:25', 3, 'Biblioteca'],
].map(([starts_at, ends_at, index, classroom], id) => ({
  id, starts_at, ends_at, classroom, subject: subjects[index] ?? { name: 'Receso' },
}))

export function demoApi() {
  const today = dateKey()
  const at = (days, time) => addDays(today, days) + 'T' + time + ':00-04:00'
  const assignments = [
    ['circuitos', 1, 'Circuitos en serie', 'Dibuja el circuito y calcula la resistencia total.', 'homework', 1, 'URGENT', 30],
    ['ondas', 0, 'Ondas y sonido', 'Explica cómo cambia el tono con la frecuencia.', 'presentation', 2, 'IMPORTANT', 45],
    ['funciones', 2, 'Funciones lineales', 'Representa las tres funciones en el mismo plano.', 'exam', 5, 'UPCOMING', 50],
    ['lectura', 3, 'Crónica de viaje', 'Elige un lugar y escribe una crónica breve.', 'homework', 7, 'LOW', 25],
  ].map(([id, index, title, description, type, days, urgency_level, estimated_minutes]) => ({
    id, title, description, type, urgency_level, estimated_minutes, status: 'pending',
    subject: subjects[index], due_at: at(days, '16:00'),
  }))
  const calendar = [
    ...assignments.map(assignment => ({ kind: 'assignment', assignment, at: assignment.due_at })),
    { id: 'feria', kind: 'event', title: 'Feria de ciencias', at: at(3, '10:00'), location: 'Auditorio' },
    { id: 'club', kind: 'event', title: 'Club de robótica', at: at(6, '14:00'), location: 'Laboratorio 2' },
  ]
  const progress = new Map()

  return (req, res, next) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')
    if (!/^\/(api|auth|media|campus-api)\//.test(pathname)) return next()
    function send(data, status = 200) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    }
    if (pathname === '/auth/login') {
      res.writeHead(302, { Location: '/inicio' })
      return res.end()
    }
    if (pathname === '/auth/logout') return send({ ok: true })
    if (pathname === '/api/account/me') return send({ user })
    if (pathname === '/api/account/context') return send(context)
    if (pathname === '/api/gallery') return send({ items: [], hasMore: false })
    if (pathname.startsWith('/api/account/courses/demo/external/')) return send([])
    if (pathname === '/api/account/assignments/progress') {
      const ids = (searchParams.get('ids') ?? '').split(',')
      return send(ids.map(id => progress.get(id)).filter(Boolean))
    }
    if (pathname === '/api/account/assignments/completed') return send({ items: [...progress.values()].reverse() })
    if (pathname === '/api/account/summary') {
      const late = [...progress.values()].filter(item => item.seconds_before_due < 0).length
      return send({ completed_total: progress.size, completed_on_time: progress.size - late, completed_late: late })
    }
    const match = pathname.match(/^\/api\/account\/assignments\/([^/]+)\/complete$/)
    const task = assignments.find(item => item.id === match?.[1])
    if (task && req.method === 'POST') {
      const now = new Date()
      const result = {
        assignment_id: task.id, title: task.title, subject: task.subject.name, completed: true,
        completed_at: now.toISOString(), seconds_before_due: Math.floor((Date.parse(task.due_at) - now.getTime()) / 1000),
      }
      progress.set(task.id, result)
      return send(result)
    }
    if (task && req.method === 'DELETE') {
      progress.delete(task.id)
      return send({ assignment_id: task.id, completed: false })
    }
    const resource = pathname.replace(/^\/api\/academic\/courses\/demo\//, '')
    const from = searchParams.get('from') || '0000-01-01'
    const to = searchParams.get('to') || '9999-12-31'
    const inRange = iso => iso.slice(0, 10) >= from && iso.slice(0, 10) <= to
    if (resource === 'now') return send({ today_classes: schedule })
    if (resource === 'schedule') return send(schedule)
    if (resource === 'students') return send(students)
    if (resource === 'subjects') return send(subjects)
    if (resource === 'calendar') return send(calendar.filter(item => inRange(item.at)))
    if (resource === 'assignments') {
      const accepts = (key, value) => !searchParams.get(key) || searchParams.get(key) === value
      return send(assignments.filter(item => inRange(item.due_at) && accepts('subject', item.subject.id)
        && accepts('type', item.type) && accepts('status', item.status)))
    }
    const detail = assignments.find(item => resource === 'assignments/' + item.id)
    if (detail) return send(detail)
    return send({ ok: false, error: 'demo_unavailable' }, 404)
  }
}
