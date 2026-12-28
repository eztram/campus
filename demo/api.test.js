import { expect, it, vi } from 'vitest'
import { execFileSync } from 'node:child_process'
import { demoApi } from './api.js'

it('carga la configuración de la demo en Node antes de iniciar Vite', () => {
  execFileSync(process.execPath, ['--input-type=module', '-e', "await import('./demo/vite.config.js')"])
})

function request(api, url, method = 'GET') {
  const response = {
    writeHead(status) { this.status = status },
    end(body) { this.data = JSON.parse(body) },
  }
  api({ url, method }, response, () => { throw new Error('Ruta sin simular: ' + url) })
  return response
}

it('limita las peticiones de datos a la demo y deja pasar los archivos de la interfaz', () => {
  const api = demoApi()
  const next = vi.fn()
  api({ url: '/src/main.jsx' }, {}, next)
  expect(next).toHaveBeenCalledOnce()
  expect(request(api, '/api/campus-admin/courses/demo').status).toBe(404)
  expect(request(api, '/campus-api/public/transparency').status).toBe(404)
  expect(request(api, '/api/account/me').data.user.name).toBe('Luna Reyes')
})

it('permite pasar de una clase a sus tareas y consultar el detalle', () => {
  const api = demoApi()
  const { default_course_id: course } = request(api, '/api/account/context').data
  const base = '/api/academic/courses/' + course
  const lesson = request(api, base + '/schedule').data.find(item => item.subject.name === 'Electrónica')
  const results = request(api, base + '/assignments?subject=' + lesson.subject.id).data
  expect(results).toHaveLength(1)
  expect(results[0].title).toBe('Circuitos en serie')
  expect(request(api, base + '/assignments/' + results[0].id).data).toEqual(results[0])
  expect(request(api, base + '/assignments/desconocida').status).toBe(404)
})

it('actualiza el historial y descarta el progreso al reiniciar la demo', () => {
  const api = demoApi()
  const base = '/api/account/assignments'
  const action = base + '/circuitos/complete'
  const summary = '/api/account/summary'
  expect(request(api, action, 'POST').data.completed).toBe(true)
  expect(request(api, base + '/progress?ids=ondas').data).toEqual([])
  expect(request(api, base + '/progress?ids=circuitos').data).toHaveLength(1)
  expect(request(api, base + '/completed').data.items[0].assignment_id).toBe('circuitos')
  expect(request(api, summary).data.completed_total).toBe(1)
  expect(request(demoApi(), summary).data.completed_total).toBe(0)
  expect(request(api, action, 'DELETE').data.completed).toBe(false)
  expect(request(api, summary).data.completed_total).toBe(0)
})
