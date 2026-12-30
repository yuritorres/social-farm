// Confere o que o painel precisa neste Mac e ajuda a instalar o que falta.
// No terminal, pergunta antes de cada passo. Sem terminal (um agente, por exemplo), só mostra o que fazer.
import './alias.mjs'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'

const { env, latestBatch } = await import('../src/server/iphone-runner.ts')

const CODEX_INSTALL = 'npm install -g @openai/codex'
const IPH_INSTALL = 'curl -fsSL https://raw.githubusercontent.com/HyunSeob/iphone-cli/main/install.sh | sh'
const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY)

// O mesmo PATH da fila: se funciona aqui, funciona no painel.
const read = (command, args) => {
  const { status, stdout } = spawnSync(command, args, { env: env(), encoding: 'utf8', timeout: 20_000 })
  return { ok: status === 0, stdout: stdout ?? '' }
}

const ok = (text) => console.log(`✓ ${text}`)
const missing = (text, command) => console.log(`✗ ${text}\n  Rode: ${command}`)

const confirm = async (question) => {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = (await terminal.question(`  ${question} [S/n] `)).trim().toLowerCase()
    return ['', 's', 'sim'].includes(answer)
  } finally {
    terminal.close()
  }
}

/** Se faltar, oferece o comando e confere de novo. */
const ensure = async ({ check, ready, problem, command, question }) => {
  if (check()) {
    ok(ready)
    return true
  }
  missing(problem, command)
  if (!interactive || !(await confirm(question))) return false
  spawnSync('/bin/sh', ['-c', command], { env: env(), stdio: 'inherit' })
  if (check()) {
    ok(ready)
    return true
  }
  console.log(`✗ Ainda não deu certo. Confira a mensagem acima e rode "pnpm configurar" de novo.`)
  return false
}

const phoneReady = () => {
  const { stdout } = read('iph', ['devices'])
  if (!stdout.trim().startsWith('{')) return false
  return (JSON.parse(stdout).devices ?? []).some((device) => device.ready)
}

const steps = [
  {
    check: () => read('codex', ['--version']).ok,
    ready: 'Codex CLI instalado',
    problem: 'O Codex CLI não está instalado.',
    command: CODEX_INSTALL,
    question: 'Instalar agora?',
  },
  {
    check: () => read('codex', ['login', 'status']).ok,
    ready: 'Codex conectado à sua conta',
    problem: 'O Codex ainda não está conectado à sua conta.',
    command: 'codex login',
    question: 'Entrar agora? O navegador vai abrir.',
  },
  {
    check: () => read('iph', ['--version']).ok,
    ready: 'iPhone CLI (iph) instalado',
    problem: 'O iPhone CLI (iph) não está instalado.',
    command: IPH_INSTALL,
    question: 'Baixar e instalar agora?',
  },
  {
    check: phoneReady,
    ready: 'iPhone pronto',
    problem: 'Nenhum iPhone pronto. Conecte o cabo, desbloqueie e toque em Confiar.',
    command: 'iph setup --human',
    question: 'Preparar o iPhone agora?',
  },
]

const main = async () => {
  if (process.platform !== 'darwin') {
    console.log('✗ As sessões no iPhone só funcionam no macOS.')
    return false
  }
  // O preparo do iPhone envia gestos e atrapalharia uma sessão em andamento.
  if (latestBatch()?.active) {
    console.log('✗ Há uma fila rodando no iPhone. Espere terminar ou pare a fila no painel.')
    return false
  }
  for (const step of steps) if (!(await ensure(step))) return false
  return true
}

if (await main()) console.log('\nTudo pronto. Rode "pnpm dev" e abra http://127.0.0.1:4477')
else {
  console.log('\nO painel já abre com "pnpm dev". Só as sessões no iPhone dependem destes passos.')
  process.exitCode = 1
}
