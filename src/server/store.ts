import { getDb, inTransaction } from '@/server/db'
import { nowInSeconds } from '@/lib/dates'
import type { Platform } from '@/lib/platform'
import type { TikTokProfile, TikTokVideo } from '@/server/tiktok'
import type {
  Account, FollowerSnapshot, Persona, PersonaStatus, Photo, Post, Video, WarmupEntry, WarmupRule, WarmupSession,
} from '@/lib/types'

const ACCOUNT_COLUMNS = `
  id, persona_id AS personaId, platform, handle, nickname, bio, avatar_file AS avatarFile, followers, likes,
  video_count AS videoCount, last_attempt_at AS lastAttemptAt, last_synced_at AS lastSyncedAt, last_error AS lastError,
  marked_warm_at AS markedWarmAt
`

const VIDEO_QUERY = `
  SELECT v.id, v.account_id AS accountId, a.handle, v.description, v.posted_at AS postedAt, v.duration,
    v.cover_file AS coverFile, v.views, v.likes, v.comments, v.shares, v.saves
  FROM videos v JOIN accounts a ON a.id = v.account_id
`

const all = <Row>(sql: string, ...params: (string | number)[]): Row[] =>
  getDb().prepare(sql).all(...params) as Row[]

const one = <Row>(sql: string, ...params: (string | number)[]): Row | null => all<Row>(sql, ...params)[0] ?? null

interface PhotoRow extends Omit<Photo, 'isMain'> {
  isMain: number
}

const toPhoto = (row: PhotoRow): Photo => ({ ...row, isMain: row.isMain === 1 })

export const listPersonas = (): Persona[] =>
  all<Persona>('SELECT id, name, about, status FROM personas ORDER BY status, name COLLATE NOCASE')

export const getPersona = (id: number): Persona | null =>
  one<Persona>('SELECT id, name, about, status FROM personas WHERE id = ?', id)

export const listPhotos = (): Photo[] =>
  all<PhotoRow>('SELECT id, persona_id AS personaId, file, is_main AS isMain FROM photos ORDER BY is_main DESC, id').map(toPhoto)

export const listAccounts = (): Account[] => all<Account>(`SELECT ${ACCOUNT_COLUMNS} FROM accounts ORDER BY id`)

export const getAccount = (id: number): Account | null =>
  one<Account>(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE id = ?`, id)

export const findAccountOwner = (handle: string, platform: Platform = 'tiktok'): string | null =>
  one<{ name: string }>(
    'SELECT p.name FROM accounts a JOIN personas p ON p.id = a.persona_id WHERE a.handle = ? AND a.platform = ?',
    handle, platform,
  )?.name ?? null

export const listVideos = (): Video[] => all<Video>(`${VIDEO_QUERY} ORDER BY v.posted_at DESC`)

export const countVideos = (accountId: number): number =>
  one<{ total: number }>('SELECT COUNT(*) AS total FROM videos WHERE account_id = ?', accountId)?.total ?? 0

export const listFollowerSnapshots = (): FollowerSnapshot[] =>
  all<FollowerSnapshot>('SELECT account_id AS accountId, day, followers FROM account_snapshots ORDER BY day')

export const insertPersona = (name: string, about: string): number =>
  Number(
    getDb()
      .prepare('INSERT INTO personas (name, about, created_at) VALUES (?, ?, ?)')
      .run(name, about, nowInSeconds()).lastInsertRowid,
  )

export const updatePersona = (id: number, name: string, about: string, status: PersonaStatus): void => {
  getDb().prepare('UPDATE personas SET name = ?, about = ?, status = ? WHERE id = ?').run(name, about, status, id)
}

const listAccountMedia = (accountId: number): string[] =>
  all<{ file: string }>(
    `SELECT cover_file AS file FROM videos WHERE account_id = ? AND cover_file IS NOT NULL
     UNION SELECT avatar_file FROM accounts WHERE id = ? AND avatar_file IS NOT NULL`,
    accountId,
    accountId,
  ).map(({ file }) => file)

/** Devolve os arquivos que ficaram sem dono, para quem chamou apagar do disco. */
export const deletePersona = (id: number): string[] => {
  const accounts = listAccounts().filter(({ personaId }) => personaId === id)
  const photos = listPhotos().filter(({ personaId }) => personaId === id)
  const files = [...photos.map(({ file }) => file), ...accounts.flatMap((account) => listAccountMedia(account.id))]
  getDb().prepare('DELETE FROM personas WHERE id = ?').run(id)
  return files
}

export const insertAccount = (personaId: number, handle: string, platform: Platform = 'tiktok'): number =>
  Number(
    getDb().prepare('INSERT INTO accounts (persona_id, handle, platform) VALUES (?, ?, ?)').run(personaId, handle, platform).lastInsertRowid,
  )

export const deleteAccount = (id: number): string[] => {
  const files = listAccountMedia(id)
  getDb().prepare('DELETE FROM accounts WHERE id = ?').run(id)
  return files
}

export const insertPhoto = (personaId: number, file: string): void => {
  getDb()
    .prepare(
      `INSERT INTO photos (persona_id, file, is_main)
       VALUES (?, ?, NOT EXISTS (SELECT 1 FROM photos WHERE persona_id = ? AND is_main = 1))`,
    )
    .run(personaId, file, personaId)
}

export const setMainPhoto = (photo: Photo): void => {
  getDb().prepare('UPDATE photos SET is_main = (id = ?) WHERE persona_id = ?').run(photo.id, photo.personaId)
}

export const deletePhoto = (photo: Photo): void => {
  inTransaction(() => {
    const db = getDb()
    db.prepare('DELETE FROM photos WHERE id = ?').run(photo.id)
    if (photo.isMain) {
      db.prepare(
        'UPDATE photos SET is_main = 1 WHERE id = (SELECT MIN(id) FROM photos WHERE persona_id = ?)',
      ).run(photo.personaId)
    }
  })
}

export const findAccountByHandle = (handle: string, platform: Platform = 'tiktok'): Account | null =>
  one<Account>(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE handle = ? AND platform = ?`, handle, platform)

export const setMarkedWarm = (accountId: number, markedAt: number | null): void => {
  getDb().prepare('UPDATE accounts SET marked_warm_at = ? WHERE id = ?').run(markedAt, accountId)
}

export const listWarmupSessions = (): WarmupSession[] =>
  all<WarmupSession>(
    `SELECT id, account_id AS accountId, started_at AS startedAt, minutes, videos_watched AS videosWatched,
       videos_partial AS videosPartial, likes,
       comments, follows, saves, searches, notes, warning
     FROM warmup_sessions ORDER BY started_at DESC`,
  )

const warmupValues = (entry: WarmupEntry): (string | number)[] => [
  entry.startedAt, entry.minutes, entry.videosWatched, entry.videosPartial, entry.likes, entry.comments, entry.follows, entry.saves,
  entry.searches, entry.notes, entry.warning,
]

/** Devolve false quando a conta já tem um aquecimento nesse mesmo horário. */
export const insertWarmup = (accountId: number, entry: WarmupEntry): boolean =>
  getDb()
    .prepare(
      `INSERT INTO warmup_sessions (started_at, minutes, videos_watched, videos_partial, likes, comments, follows, saves, searches, notes,
         warning, account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (account_id, started_at) DO NOTHING`,
    )
    .run(...warmupValues(entry), accountId).changes > 0

/** Devolve false quando o horário novo já pertence a outro aquecimento da conta. */
export const updateWarmup = (id: number, entry: WarmupEntry): boolean =>
  getDb()
    .prepare(
      `UPDATE OR IGNORE warmup_sessions SET started_at = ?, minutes = ?, videos_watched = ?, videos_partial = ?, likes = ?, comments = ?,
         follows = ?, saves = ?, searches = ?, notes = ?, warning = ? WHERE id = ?`,
    )
    .run(...warmupValues(entry), id).changes > 0

export const deleteWarmup = (id: number): void => {
  getDb().prepare('DELETE FROM warmup_sessions WHERE id = ?').run(id)
}

export const getWarmupRule = (): WarmupRule => {
  const rule = one<WarmupRule>('SELECT days, minutes, pause_days AS pauseDays FROM warmup_rule WHERE id = 1')
  if (!rule) throw new Error('A regra de aquecimento não está no banco')
  return rule
}

export const updateWarmupRule = (rule: WarmupRule): void => {
  getDb().prepare('UPDATE warmup_rule SET days = ?, minutes = ?, pause_days = ? WHERE id = 1')
    .run(rule.days, rule.minutes, rule.pauseDays)
}

export const saveSyncFailure = (accountId: number, error: string): void => {
  getDb()
    .prepare('UPDATE accounts SET last_attempt_at = ?, last_error = ? WHERE id = ?')
    .run(nowInSeconds(), error, accountId)
}

export const saveProfile = (accountId: number, profile: TikTokProfile, avatarFile: string | null, day: string): void => {
  inTransaction(() => {
    const db = getDb()
    db.prepare(
      `UPDATE accounts SET nickname = ?, bio = ?, avatar_file = COALESCE(?, avatar_file), followers = ?, likes = ?,
         video_count = ? WHERE id = ?`,
    ).run(profile.nickname, profile.bio, avatarFile, profile.followers, profile.likes, profile.videoCount, accountId)
    db.prepare(
      `INSERT INTO account_snapshots (account_id, day, followers, likes, video_count) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (account_id, day) DO UPDATE SET followers = excluded.followers, likes = excluded.likes,
         video_count = excluded.video_count`,
    ).run(accountId, day, profile.followers, profile.likes, profile.videoCount)
  })
}

export const saveVideos = (
  accountId: number,
  videos: TikTokVideo[],
  covers: Map<string, string>,
  day: string,
): void => {
  inTransaction(() => {
    const db = getDb()
    const upsertVideo = db.prepare(
      `INSERT INTO videos (id, account_id, description, posted_at, duration, cover_file, views, likes, comments, shares, saves)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET account_id = excluded.account_id, description = excluded.description,
         cover_file = COALESCE(excluded.cover_file, cover_file), views = excluded.views, likes = excluded.likes,
         comments = excluded.comments, shares = excluded.shares, saves = excluded.saves`,
    )
    const upsertSnapshot = db.prepare(
      `INSERT INTO video_snapshots (video_id, day, views, likes, comments, shares, saves) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (video_id, day) DO UPDATE SET views = excluded.views, likes = excluded.likes,
         comments = excluded.comments, shares = excluded.shares, saves = excluded.saves`,
    )
    for (const video of videos) {
      const stats = [video.views, video.likes, video.comments, video.shares, video.saves] as const
      upsertVideo.run(
        video.id, accountId, video.description, video.postedAt, video.duration, covers.get(video.id) ?? null, ...stats,
      )
      upsertSnapshot.run(video.id, day, ...stats)
    }
    const now = nowInSeconds()
    db.prepare('UPDATE accounts SET last_attempt_at = ?, last_synced_at = ?, last_error = NULL WHERE id = ?')
      .run(now, now, accountId)
  })
}

export const listVideosWithCover = (accountId: number): Set<string> =>
  new Set(
    all<{ id: string }>('SELECT id FROM videos WHERE account_id = ? AND cover_file IS NOT NULL', accountId)
      .map(({ id }) => id),
  )

export const listPosts = (): Post[] =>
  all<Post>(
    `SELECT id, account_id AS accountId, caption, scheduled_at AS scheduledAt, video_file AS videoFile, video_name AS videoName,
       published_at AS publishedAt
     FROM posts ORDER BY published_at IS NOT NULL, published_at DESC, scheduled_at, id`,
  )

export type PostEntry = Pick<Post, 'accountId' | 'caption' | 'scheduledAt' | 'videoFile' | 'videoName'>

export const insertPost = ({ accountId, caption, scheduledAt, videoFile, videoName }: PostEntry): void => {
  getDb()
    .prepare('INSERT INTO posts (account_id, caption, scheduled_at, video_file, video_name) VALUES (?, ?, ?, ?, ?)')
    .run(accountId, caption, scheduledAt, videoFile, videoName)
}

export const updatePost = (id: number, { accountId, caption, scheduledAt, videoFile, videoName }: PostEntry): void => {
  getDb()
    .prepare('UPDATE posts SET account_id = ?, caption = ?, scheduled_at = ?, video_file = ?, video_name = ? WHERE id = ?')
    .run(accountId, caption, scheduledAt, videoFile, videoName, id)
}

/** Depois de publicada, a cópia do vídeo não serve mais e o celular a apaga. */
export const markPostPublished = (id: number, publishedAt: number): void => {
  getDb().prepare('UPDATE posts SET published_at = ?, video_file = NULL WHERE id = ?').run(publishedAt, id)
}

export const deletePost = (id: number): void => {
  getDb().prepare('DELETE FROM posts WHERE id = ?').run(id)
}
