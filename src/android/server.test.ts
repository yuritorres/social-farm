// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { getDb, openDatabase } from '@/android/db'
import type { NativeBridge, Reminder } from '@/android/native'
import { handle } from '@/android/server'
import { encodeArguments } from '@/lib/action-body'
import type { HomeScreen, PanelScreen, PostsScreen, WarmupScreen } from '@/server/screens'

let disk: string | null
let canWrite: boolean
let reminders: Reminder[]

const act = async (name: string, ...args: unknown[]): Promise<{ ok: boolean; value?: unknown; error?: string; field?: string }> =>
  (await handle(new URL(`http://app/api/acoes/${name}`), { method: 'POST', body: encodeArguments(args) })).json()

const read = async <Screen>(path: string): Promise<Screen> => (await handle(new URL(`http://app/api/telas/${path}`))).json()

const lia = { name: 'Lia', about: '', handle: '@lia.exemplo', instagramHandle: '@lia.exemplo', photos: [] }

const warmup = (accountId: number) => ({
  accountId, sessionId: null, startedAt: '2026-12-28T13:00', minutes: '12', videosWatched: '', videosPartial: '', likes: '',
  comments: '', follows: '', saves: '', searches: '', notes: '', warning: '',
})

beforeEach(async () => {
  disk = null
  canWrite = true
  window.SocialFarmNative = {
    readDatabase: () => disk,
    writeDatabase: (base64) => {
      if (canWrite) disk = base64
      return canWrite
    },
    writeMedia: () => true,
    removeMedia: () => undefined,
    exportBackup: () => undefined,
    restoreBackup: () => undefined,
    pickVideo: () => undefined,
    publishPost: () => undefined,
    scheduleReminders: (json) => {
      reminders = JSON.parse(json)
    },
    keepVideos: () => undefined,
    remindersAllowed: () => true,
    openReminderSettings: () => undefined,
  } satisfies NativeBridge
  await openDatabase()
})

it('guarda a persona e o aquecimento depois de fechar e abrir o aplicativo', async () => {
  expect(await act('createPersonaAction', lia)).toMatchObject({ ok: true })
  const { warmups } = await read<WarmupScreen>('aquecimento')
  expect(warmups.map(({ account }) => account.platform).toSorted()).toEqual(['instagram', 'tiktok'])
  const id = warmups[0]?.account.id ?? 0
  expect(await act('saveWarmupAction', warmup(id))).toMatchObject({ ok: true })

  await openDatabase()
  const reopened = await read<WarmupScreen>('aquecimento')
  expect(reopened.warmups.find(({ account }) => account.id === id)?.sessions).toMatchObject([{ minutes: 12 }])
})

it('recusa o mesmo @ e o mesmo horário apontando o campo', async () => {
  await act('createPersonaAction', lia)
  expect(await act('createPersonaAction', { ...lia, name: 'Outra' })).toMatchObject({ ok: false, field: 'handle' })
  const id = (await read<WarmupScreen>('aquecimento')).warmups[0]?.account.id ?? 0
  await act('saveWarmupAction', warmup(id))
  expect(await act('saveWarmupAction', warmup(id))).toMatchObject({ ok: false, field: 'startedAt' })
})

it('apaga contas e aquecimentos junto com a persona mesmo depois de salvar', async () => {
  const { value } = await act('createPersonaAction', lia)
  const id = (await read<WarmupScreen>('aquecimento')).warmups[0]?.account.id ?? 0
  await act('saveWarmupAction', warmup(id))
  expect(await act('deletePersonaAction', value)).toMatchObject({ ok: true })
  expect((await read<HomeScreen>('inicio')).personas).toEqual([])
  expect(getDb().prepare('SELECT * FROM warmup_sessions').all()).toEqual([])
})

it('avisa quando o celular não consegue gravar', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  canWrite = false
  await expect(act('createPersonaAction', lia)).rejects.toThrow('não gravou')
})

it('não pede leitura do TikTok e devolve 404 para o que só existe no Mac', async () => {
  await act('createPersonaAction', lia)
  expect((await read<PanelScreen>('painel')).staleAccountIds).toEqual([])
  expect((await handle(new URL('http://app/api/iphone'))).status).toBe(404)
  expect((await handle(new URL('http://app/api/telas/personas/999'))).status).toBe(404)
})

it('agenda o aviso da postagem, muda junto com ela e cancela ao publicar ou apagar a persona', async () => {
  const { value } = await act('createPersonaAction', lia)
  const accountId = (await read<PostsScreen>('postagens')).accounts.find(({ platform }) => platform === 'tiktok')?.id
  const post = { id: null, accountId, caption: 'Olá', scheduledAt: '2099-01-10T18:00', video: { file: 'video-1.mp4', name: 'a.mp4' } }
  expect(await act('savePostAction', { ...post, scheduledAt: '2020-01-10T18:00' })).toMatchObject({ ok: false, field: 'scheduledAt' })
  expect(await act('savePostAction', { ...post, video: { file: '../ugc.db', name: 'a' } })).toMatchObject({ ok: false })
  expect(await act('savePostAction', post)).toMatchObject({ ok: true })
  expect(reminders).toMatchObject([{ at: new Date('2099-01-10T18:00').getTime(), title: 'Hora de postar no TikTok · @lia.exemplo' }])

  const id = (await read<PostsScreen>('postagens')).posts[0]?.id ?? 0
  await act('savePostAction', { ...post, id, scheduledAt: '2099-01-11T09:00' })
  expect(reminders).toMatchObject([{ id, at: new Date('2099-01-11T09:00').getTime() }])

  await act('publishPostAction', id)
  expect(reminders).toEqual([])
  expect((await read<PostsScreen>('postagens')).posts).toMatchObject([{ videoFile: null, publishedAt: expect.any(Number) }])

  await act('savePostAction', post)
  expect(reminders).toHaveLength(1)
  await act('deletePersonaAction', value)
  expect(reminders).toEqual([])
})
