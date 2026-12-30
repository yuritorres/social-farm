// Leva os dados do painel para o aplicativo Android e traz de volta, no mesmo formato dos dois lados.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const dataDir = path.resolve(process.env.UGC_DATA_DIR ?? 'data')
const database = path.join(dataDir, 'ugc.db')
const stop = (message) => {
  console.error(message)
  process.exit(1)
}
const run = (command, args, cwd) => {
  try {
    execFileSync(command, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] })
  } catch {
    stop(`O comando ${command} falhou. Nada foi alterado nos seus dados.`)
  }
}

const save = () => {
  if (!existsSync(database)) stop('Ainda não há dados para copiar.')
  const target = path.resolve(`social-farm-${new Date().toLocaleDateString('sv')}.zip`)
  const work = mkdtempSync(path.join(tmpdir(), 'ugc-copia-'))
  try {
    // Junta ao banco o que ainda está no arquivo -wal, mesmo com o painel aberto.
    const db = new DatabaseSync(database)
    db.exec(`VACUUM INTO '${path.join(work, 'ugc.db').replaceAll("'", "''")}'`)
    db.close()
    mkdirSync(path.join(dataDir, 'media'), { recursive: true })
    symlinkSync(path.join(dataDir, 'media'), path.join(work, 'media'))
    rmSync(target, { force: true })
    run('zip', ['-r', '-q', target, 'ugc.db', 'media'], work)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  console.log(`Cópia salva em ${target}`)
}

const restore = (file) => {
  if (!existsSync(file)) stop('Não encontrei esse arquivo.')
  if (existsSync(`${database}-wal`) || existsSync(`${database}-shm`)) {
    // Abrir e fechar limpa a sobra de um painel encerrado; se ela continuar, o painel está aberto.
    new DatabaseSync(database).close()
    if (existsSync(`${database}-wal`)) stop('Encerre o painel antes de restaurar.')
  }
  const incoming = `${dataDir}-nova`
  rmSync(incoming, { recursive: true, force: true })
  mkdirSync(path.join(incoming, 'media'), { recursive: true })
  run('unzip', ['-q', path.resolve(file), '-d', incoming])
  try {
    const db = new DatabaseSync(path.join(incoming, 'ugc.db'), { readOnly: true })
    db.prepare('SELECT COUNT(*) FROM personas').get()
    db.close()
  } catch {
    rmSync(incoming, { recursive: true, force: true })
    stop('Esse arquivo não é uma cópia válida. Seus dados continuam como estavam.')
  }
  const previous = `${dataDir}-anterior-${Date.now()}`
  if (existsSync(dataDir)) renameSync(dataDir, previous)
  renameSync(incoming, dataDir)
  console.log(existsSync(previous) ? `Cópia restaurada. Os dados de antes ficaram em ${previous}` : 'Cópia restaurada.')
}

const [file] = process.argv.slice(2)
if (file) restore(file)
else save()
