import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { dataDir, ensureDataDirs } from '@/server/paths'
import { migrate, prepareSchema } from '@/server/schema'

const openDatabase = (): DatabaseSync => {
  ensureDataDirs()
  const database = new DatabaseSync(path.join(dataDir, 'ugc.db'))
  database.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  prepareSchema(database)
  return database
}

// Editar o servidor em desenvolvimento faz o Vite reavaliar este módulo; o global evita abrir várias conexões.
const globalStore = globalThis as typeof globalThis & { ugcDatabase?: DatabaseSync }
if (globalStore.ugcDatabase) migrate(globalStore.ugcDatabase)

export const getDb = (): DatabaseSync => {
  globalStore.ugcDatabase ??= openDatabase()
  return globalStore.ugcDatabase
}

export const inTransaction = <T>(work: () => T): T => {
  const db = getDb()
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
