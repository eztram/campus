import { randomBytes, createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { readConfig } from '../server/core/auth.js'

const [origin = 'http://127.0.0.1:3000', file] = process.argv.slice(2)
const roster = file ? JSON.parse(readFileSync(file, 'utf8')) : [{ id: 'luna', name: 'Luna Reyes', list_number: 1 }]
const codesFile = 'private/accesos.json'
if (existsSync('.env.campus') || existsSync(codesFile)) {
  throw new Error('Ya hay credenciales. Guarda .env.campus y private/accesos.json fuera del proyecto antes de regenerarlas.')
}
const randomKey = () => randomBytes(32).toString('base64url')
const codes = []
const users = roster.map(({ id, name, email, list_number }) => {
  const token = randomKey()
  codes.push({ id, name, token })
  return { id, name, email, list_number, tokenHash: createHash('sha256').update(token).digest('hex') }
})
const env = {
  CAMPUS_ORIGIN: origin,
  CAMPUS_SESSION_SECRET: randomKey(),
  CAMPUS_USERS: JSON.stringify(users).replaceAll("'", '\\u0027').replaceAll('$', '\\u0024'),
}
readConfig(env)
const lines = Object.entries(env).map(([key, value]) => key + "='" + value + "'")
mkdirSync('private', { recursive: true, mode: 0o700 })
const options = { flag: 'wx', mode: 0o600 }
writeFileSync(codesFile, JSON.stringify(codes, null, 2) + '\n', options)
writeFileSync('.env.campus', lines.join('\n') + '\n', options)
console.log(`Configuración de ${origin} en .env.campus. Entrega a cada estudiante solo su código de ${codesFile}.`)
