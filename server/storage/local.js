import { mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { progressStore } from './progress.js'

export function localStore(path) {
  if (!path) throw new Error('Falta la ruta de la base de datos de Campus.')
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path, { timeout: 3000 })
  try {
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  } catch (error) {
    db.close()
    throw error
  }
  return {
    ...progressStore((sql, args) => db.prepare(sql).all(...args)),
    close: () => db.close(),
  }
}
