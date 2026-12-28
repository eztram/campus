import { progressStore } from './progress.js'

export function d1Store(binding) {
  if (!binding?.prepare) throw new Error('Falta la conexión a D1.')
  return progressStore(async (sql, args) => {
    const { success, results } = await binding.prepare(sql).bind(...args).run()
    if (!success || !Array.isArray(results)) throw new Error('Falló la consulta a D1.')
    return results
  })
}
