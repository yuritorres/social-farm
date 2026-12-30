import { persistDatabase } from '@/android/db'
import { syncReminders } from '@/android/reminders'
import { decodeArguments } from '@/lib/action-body'
import { readPeriod, toDays } from '@/lib/filters'
import type { Result } from '@/lib/result'
import * as actions from '@/server/actions'
import { homeScreen, panelScreen, personaScreen, postsScreen, warmupAccountScreen, warmupScreen } from '@/server/screens'

const reject = (status: number, error: string): Response => Response.json({ error }, { status })

const readScreen = ({ pathname, searchParams }: URL): object | null => {
  const days = toDays(readPeriod(searchParams))
  const [name, id] = pathname.replace('/api/telas/', '').split('/')
  if (id !== undefined) {
    if (name === 'personas') return personaScreen(id, days)
    return name === 'aquecimento' ? warmupAccountScreen(id) : null
  }
  // Nada para atualizar sozinho: a leitura do TikTok só existe no Mac.
  if (name === 'painel') return { ...panelScreen(), staleAccountIds: [] }
  if (name === 'postagens') return postsScreen()
  if (name === 'inicio') return homeScreen(days)
  return name === 'aquecimento' ? warmupScreen() : null
}

const runAction = async (name: string, body: FormData): Promise<Response> => {
  if (!Object.hasOwn(actions, name)) return reject(404, 'Essa ação não existe.')
  const action = actions[name as keyof typeof actions] as (...args: unknown[]) => Promise<Result<unknown>>
  const result = await action(...decodeArguments(body))
  if (result.ok) {
    persistDatabase()
    syncReminders()
  }
  return Response.json(result)
}

/** Faz no próprio celular o papel de `src/server/app.ts`, com os mesmos endereços. */
export const handle = async (url: URL, init?: RequestInit): Promise<Response> => {
  if (url.pathname.startsWith('/api/telas/')) {
    const data = readScreen(url)
    return data ? Response.json(data) : reject(404, 'Não encontrado.')
  }
  if (url.pathname.startsWith('/api/acoes/') && init?.body instanceof FormData)
    return runAction(url.pathname.replace('/api/acoes/', ''), init.body)
  return reject(404, 'Não disponível no Android.')
}

/** As telas continuam chamando `fetch('/api/…')`; aqui o pedido é atendido sem sair do aplicativo. */
export const installServer = (): void => {
  const original = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href)
    return url.origin === location.origin && url.pathname.startsWith('/api/') ? handle(url, init) : original(input, init)
  }
}
