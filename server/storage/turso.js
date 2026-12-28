import { progressStore } from './progress.js'

// https://docs.turso.tech/sdk/http/reference
export function tursoStore({ TURSO_DATABASE_URL, TURSO_AUTH_TOKEN }) {
  const base = TURSO_DATABASE_URL?.replace(/^(libsql|turso):\/\//, 'https://')
  if (!base || !TURSO_AUTH_TOKEN) throw new Error('Falta configurar Turso.')
  const url = new URL(base)
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Revisa TURSO_DATABASE_URL.')
  }
  return progressStore(async (sql, params) => {
    const args = params.map(value => ({ type: 'text', value }))
    const response = await fetch(`${url.origin}/v2/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TURSO_AUTH_TOKEN}`, 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ requests: [
        { type: 'execute', stmt: { sql, args } },
        { type: 'close' },
      ] }),
    })
    if (!response.ok) throw new Error(`Turso devolvió HTTP ${response.status}.`)
    // Los errores de SQL también se devuelven con HTTP 200.
    const result = (await response.json()).results?.[0]
    const rows = result?.response?.result?.rows
    if (result?.type !== 'ok' || !Array.isArray(rows)) throw new Error('Falló la consulta a Turso.')
    return rows.map(([assignment, completed]) => ({
      assignment_id: assignment.value, completed_at: completed.value,
    }))
  })
}
