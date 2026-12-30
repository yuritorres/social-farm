// Abre o painel de verdade com dados descartáveis e confere o caminho principal. Usado na verificação do Windows.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import sharp from 'sharp'

const root = path.join(import.meta.dirname, '..')
const work = mkdtempSync(path.join(tmpdir(), 'ugc-painel-'))
const env = { ...process.env, UGC_DATA_DIR: path.join(work, 'data') }
const address = 'http://127.0.0.1:4477'
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const copy = path.join(root, 'scripts', 'copia.mjs')

const open = async () => {
  const panel = spawn(process.execPath, [vite], { cwd: root, env, stdio: 'inherit' })
  for (let attempt = 0; attempt < 60; attempt++) {
    const response = await fetch(`${address}/api/telas/inicio`).catch(() => null)
    if (response?.ok) return panel
    await wait(500)
  }
  panel.kill()
  throw new Error('O painel não abriu')
}
const close = async (panel) => {
  const closed = new Promise((resolve) => panel.once('exit', resolve))
  panel.kill()
  await closed
}
const read = async (screen) => (await fetch(`${address}/api/telas/${screen}`)).json()
const runCopy = (...args) => spawnSync(process.execPath, [copy, ...args], { cwd: work, env, encoding: 'utf8' })

let panel = await open()
try {
  const photo = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#c85a28' } }).png().toBuffer()
  const body = new FormData()
  body.append('arquivos', new File([photo], 'foto.png', { type: 'image/png' }))
  body.append('argumentos', JSON.stringify([{ name: 'Lia', about: '', handle: '@lia.exemplo', instagramHandle: '', photos: [{ $arquivo: 0 }] }]))
  const response = await fetch(`${address}/api/acoes/createPersonaAction`, { method: 'POST', body, headers: { 'sec-fetch-site': 'same-origin' } })
  assert.deepEqual(await response.json(), { ok: true, value: 1 })

  const { personas } = await read('inicio')
  const image = await fetch(`${address}/media/${personas[0].overview.photos[0].file}`)
  const { width, height, format } = await sharp(Buffer.from(await image.arrayBuffer())).metadata()
  assert.deepEqual({ width, height, format }, { width: 1600, height: 1067, format: 'jpeg' })
  assert.equal((await read('aquecimento')).phoneSupported, process.platform === 'darwin')

  const page = await fetch(address, { headers: { accept: 'text/html' } })
  assert.match(await page.text(), /id="root"/)

  // O navegador não pode baixar o banco pela pasta do projeto. Só confere onde não há dados reais.
  const projectData = path.join(root, 'data')
  if (!existsSync(projectData)) {
    mkdirSync(projectData)
    writeFileSync(path.join(projectData, 'ugc.db'), 'segredo')
    try {
      const leak = await fetch(`${address}/data/ugc.db`)
      assert.equal(leak.status, 403)
    } finally {
      rmSync(projectData, { recursive: true })
    }
  }

  const saved = runCopy()
  assert.equal(saved.status, 0, saved.stderr)
} finally {
  await close(panel)
}

const zip = readdirSync(work).find((name) => name.endsWith('.zip'))
rmSync(env.UGC_DATA_DIR, { recursive: true })
const restored = runCopy(zip)
assert.equal(restored.status, 0, restored.stderr)
panel = await open()
try {
  const { personas } = await read('inicio')
  assert.equal(personas[0].overview.persona.name, 'Lia')
  assert.equal((await fetch(`${address}/media/${personas[0].overview.photos[0].file}`)).status, 200)
} finally {
  await close(panel)
}
rmSync(work, { recursive: true, force: true })
console.log('O painel abriu, gravou, converteu a foto e restaurou a cópia.')
