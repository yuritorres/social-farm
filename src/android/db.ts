import initSqlJs, { type Database, type SqlValue } from 'sql.js'
import { fromBase64, native, toBase64 } from '@/android/native'
import { prepareSchema } from '@/server/schema'

type Row = Record<string, SqlValue>

interface Statement {
  all: (...params: SqlValue[]) => Row[]
  get: (...params: SqlValue[]) => Row | undefined
  run: (...params: SqlValue[]) => { lastInsertRowid: number; changes: number }
}

/** A parte do `DatabaseSync` do Node que `src/server/store.ts` usa, sobre o SQLite em WebAssembly. */
class AndroidDatabase {
  isTransaction = false
  readonly #database: Database

  constructor(database: Database) {
    this.#database = database
  }

  exec(sql: string): void {
    this.#database.exec(sql)
    if (/^\s*BEGIN/i.test(sql)) this.isTransaction = true
    if (/^\s*(COMMIT|ROLLBACK)/i.test(sql)) this.isTransaction = false
  }

  prepare(sql: string): Statement {
    const all = (...params: SqlValue[]): Row[] => {
      const statement = this.#database.prepare(sql)
      try {
        statement.bind(params)
        const rows: Row[] = []
        while (statement.step()) rows.push(statement.getAsObject())
        return rows
      } finally {
        statement.free()
      }
    }
    return {
      all,
      get: (...params) => all(...params)[0],
      run: (...params) => {
        all(...params)
        const [inserted] = this.#database.exec('SELECT last_insert_rowid()')
        return { lastInsertRowid: Number(inserted?.values[0]?.[0]), changes: this.#database.getRowsModified() }
      },
    }
  }

  export(): Uint8Array {
    const bytes = this.#database.export()
    // O sql.js reabre o banco ao exportar, e as chaves estrangeiras voltam desligadas.
    this.#database.exec('PRAGMA foreign_keys = ON')
    return bytes
  }
}

let current: AndroidDatabase | null = null

/** Precisa terminar antes de a tela pedir os primeiros dados. */
export const openDatabase = async (locateFile?: () => string): Promise<void> => {
  const sqlite = await initSqlJs(locateFile ? { locateFile } : undefined)
  const saved = native().readDatabase()
  const database = new AndroidDatabase(new sqlite.Database(saved ? fromBase64(saved) : undefined))
  database.exec('PRAGMA foreign_keys = ON')
  prepareSchema(database)
  current = database
}

export const getDb = (): AndroidDatabase => {
  if (!current) throw new Error('O banco ainda não foi aberto')
  return current
}

/** O banco vive na memória; sem isto, a mudança se perde quando o Android encerra o aplicativo. */
export const persistDatabase = (): void => {
  if (!native().writeDatabase(toBase64(getDb().export()))) throw new Error('O Android não gravou o banco')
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
