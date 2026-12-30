// Leva os dados do painel para outro computador ou para o Android, e traz de volta, no mesmo formato.
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { unzipSync, zipSync } from 'fflate'

const DATABASE = 'ugc.db'
const MEDIA_ENTRY = /^media\/[\w-]+\.(jpg|png|webp)$/

const dataDir = path.resolve(process.env.UGC_DATA_DIR ?? 'data')
const database = path.join(dataDir, DATABASE)
const stop = (message) => {
  console.error(message)
  process.exit(1)
}

const save = () => {
  if (!existsSync(database)) stop('Ainda não há dados para copiar.')
  const target = path.resolve(`social-farm-${new Date().toLocaleDateString('sv')}.zip`)
  const work = mkdtempSync(path.join(tmpdir(), 'ugc-copia-'))
  try {
    // Junta ao banco o que ainda está no arquivo -wal, mesmo com o painel aberto.
    const db = new DatabaseSync(database)
    db.exec(`VACUUM INTO '${path.join(work, DATABASE).replaceAll("'", "''")}'`)
    db.close()
    const mediaDir = path.join(dataDir, 'media')
    const names = existsSync(mediaDir) ? readdirSync(mediaDir).map((name) => `media/${name}`) : []
    // As imagens já são comprimidas; tentar de novo só gastaria tempo.
    const media = names.filter((name) => MEDIA_ENTRY.test(name)).map((name) => [name, [readFileSync(path.join(dataDir, name)), { level: 0 }]])
    writeFileSync(target, zipSync({ [DATABASE]: readFileSync(path.join(work, DATABASE)), ...Object.fromEntries(media) }))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  console.log(`Cópia salva em ${target}`)
}

/** Devolve a pasta pronta para entrar no lugar da atual. */
const open = (file) => {
  const incoming = `${dataDir}-nova`
  rmSync(incoming, { recursive: true, force: true })
  mkdirSync(path.join(incoming, 'media'), { recursive: true })
  try {
    // Só nomes conhecidos: um caminho como ../ escreveria fora da pasta.
    const entries = unzipSync(readFileSync(file), { filter: ({ name }) => name === DATABASE || MEDIA_ENTRY.test(name) })
    for (const [name, content] of Object.entries(entries)) writeFileSync(path.join(incoming, name), content)
    const db = new DatabaseSync(path.join(incoming, DATABASE), { readOnly: true })
    try {
      db.prepare('SELECT COUNT(*) FROM personas').get()
    } finally {
      db.close()
    }
    return incoming
  } catch {
    rmSync(incoming, { recursive: true, force: true })
    return stop('Esse arquivo não é uma cópia válida. Seus dados continuam como estavam.')
  }
}

const restore = (file) => {
  if (!existsSync(file)) stop('Não encontrei esse arquivo.')
  if (existsSync(`${database}-wal`)) {
    // Abrir, ler e fechar limpa a sobra de um painel encerrado; se ela continuar, o painel está aberto.
    const db = new DatabaseSync(database)
    db.prepare('PRAGMA user_version').get()
    db.close()
    if (existsSync(`${database}-wal`)) stop('Encerre o painel antes de restaurar.')
  }
  const incoming = open(file)
  const previous = `${dataDir}-anterior-${Date.now()}`
  try {
    if (existsSync(dataDir)) renameSync(dataDir, previous)
    renameSync(incoming, dataDir)
  } catch {
    // O Windows não renomeia uma pasta com arquivos em uso.
    if (!existsSync(dataDir) && existsSync(previous)) renameSync(previous, dataDir)
    rmSync(incoming, { recursive: true, force: true })
    stop('Não consegui trocar os dados. Encerre o painel, feche a pasta e tente de novo.')
  }
  console.log(existsSync(previous) ? `Cópia restaurada. Os dados de antes ficaram em ${previous}` : 'Cópia restaurada.')
}

const [file] = process.argv.slice(2)
if (file) restore(file)
else save()
