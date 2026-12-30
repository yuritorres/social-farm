import { addDays, startOfDay, toDay } from '@/lib/dates'
import { edition } from '@/lib/edition'
import type { Account, FollowerSnapshot, Video } from '@/lib/types'

const MIN_VIDEOS_TO_COMPARE = 5

export type VideoStats = Pick<Video, 'postedAt' | 'views' | 'likes' | 'comments' | 'shares' | 'saves'>

/** Sem leitura do TikTok, seguidores e vídeos só apareceriam como zero ou traço. */
export const hasMetrics = (accounts: Pick<Account, 'platform' | 'lastSyncedAt'>[]): boolean =>
  accounts.some(({ platform, lastSyncedAt }) => platform === 'tiktok' && (edition.readsTikTok || lastSyncedAt !== null))

export interface Summary {
  posts: number
  views: number
  medianViews: number | null
  engagement: number | null
}

export interface PostingDay {
  day: string
  date: Date
  posts: number
}

export const median = (values: number[]): number | null => {
  if (values.length === 0) return null
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle] ?? 0
  return sorted.length % 2 === 1 ? upper : Math.round(((sorted[middle - 1] ?? 0) + upper) / 2)
}

export const CEILING_TIMES_MEDIAN = 6

/** Topo do gráfico: limita a escala para um vídeo viral não achatar todos os outros. */
export const chartCeiling = (views: number[]): number => {
  const highest = Math.max(...views, 1)
  const reference = median(views)
  return reference ? Math.min(highest, reference * CEILING_TIMES_MEDIAN) : highest
}

const NICE_STEPS = [1, 2, 2.5, 5, 10]

/** Marcas redondas para o eixo, de zero até o topo: 0, 5 mil, 10 mil… */
export const axisTicks = (ceiling: number, spaces = 4): number[] => {
  const rough = ceiling / spaces
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const factor = NICE_STEPS.findLast((nice) => nice * magnitude <= rough) ?? 1
  // Views são inteiras: abaixo de 1 as marcas se repetiriam.
  const step = Math.max(1, factor * magnitude)
  return Array.from({ length: Math.floor(ceiling / step) + 1 }, (_, index) => index * step)
}

export const engagementOf = (video: VideoStats): number | null =>
  video.views === 0 ? null : (video.likes + video.comments + video.shares + video.saves) / video.views

export const summarize = (videos: VideoStats[]): Summary => {
  const views = videos.reduce((total, video) => total + video.views, 0)
  const interactions = videos.reduce(
    (total, video) => total + video.likes + video.comments + video.shares + video.saves,
    0,
  )
  return {
    posts: videos.length,
    views,
    medianViews: median(videos.map((video) => video.views)),
    engagement: views === 0 ? null : interactions / views,
  }
}

/** `days` inclui hoje; null significa todo o histórico. */
export const periodStart = (days: number | null, now = new Date()): Date | null =>
  days === null ? null : addDays(startOfDay(now), 1 - days)

export const postedSince = <T extends VideoStats>(videos: T[], start: Date | null): T[] =>
  start === null ? videos : videos.filter((video) => video.postedAt * 1000 >= start.getTime())

export const postingDays = (videos: VideoStats[], days: number, now = new Date()): PostingDay[] => {
  const perDay = new Map<string, number>()
  for (const video of videos) {
    const day = toDay(new Date(video.postedAt * 1000))
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
  }
  const first = addDays(startOfDay(now), 1 - days)
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(first, index)
    const day = toDay(date)
    return { day, date, posts: perDay.get(day) ?? 0 }
  })
}

/** Soma, por conta, o último número de seguidores do período menos o primeiro. Exige dois dias medidos. */
export const followerGrowth = (snapshots: FollowerSnapshot[], start: Date | null): number | null => {
  const startDay = start === null ? '' : toDay(start)
  const byAccount = Map.groupBy(
    snapshots.filter(({ day }) => day >= startDay),
    ({ accountId }) => accountId,
  )
  const growths = [...byAccount.values()].flatMap((entries) => {
    const sorted = entries.toSorted((a, b) => a.day.localeCompare(b.day))
    const first = sorted.at(0)
    const last = sorted.at(-1)
    return first && last && first.day !== last.day ? [last.followers - first.followers] : []
  })
  return growths.length === 0 ? null : growths.reduce((total, growth) => total + growth, 0)
}

/** Quantas vezes o vídeo passou da mediana da conta. Com poucos vídeos a comparação não diz nada. */
export const timesMedian = (video: VideoStats, accountVideos: VideoStats[]): number | null => {
  if (accountVideos.length < MIN_VIDEOS_TO_COMPARE) return null
  const reference = median(accountVideos.map(({ views }) => views))
  return reference ? video.views / reference : null
}
