import { type Reminder, native } from '@/android/native'
import { platforms } from '@/lib/platform'
import { listAccounts, listPosts } from '@/server/store'

const TEXT_LIMIT = 200

/** Só o que ainda vai acontecer: uma postagem atrasada já aparece marcada na tela. */
export const pendingReminders = (now = Date.now()): Reminder[] => {
  const accounts = new Map(listAccounts().map((account) => [account.id, account]))
  return listPosts().flatMap(({ id, accountId, caption, scheduledAt, publishedAt }) => {
    const account = accounts.get(accountId)
    const at = scheduledAt * 1000
    if (!account || publishedAt !== null || at <= now) return []
    return [{
      id, at,
      title: `Hora de postar no ${platforms[account.platform].name} · @${account.handle}`,
      text: caption.slice(0, TEXT_LIMIT) || 'Toque para abrir a postagem.',
    }]
  })
}

export const syncReminders = (): void => native().scheduleReminders(JSON.stringify(pendingReminders()))

/** Só ao abrir o aplicativo: no meio do uso, apagaria o vídeo de um formulário ainda não salvo. */
export const cleanVideos = (): void =>
  native().keepVideos(JSON.stringify(listPosts().flatMap(({ videoFile }) => videoFile ?? [])))
