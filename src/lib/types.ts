import type { Platform } from '@/lib/platform'

export type PersonaStatus = 'active' | 'paused'

export interface Persona {
  id: number
  name: string
  about: string
  status: PersonaStatus
}

export interface Photo {
  id: number
  personaId: number
  file: string
  isMain: boolean
}

export interface Account {
  id: number
  personaId: number
  platform: Platform
  handle: string
  nickname: string | null
  bio: string | null
  avatarFile: string | null
  followers: number | null
  likes: number | null
  videoCount: number | null
  lastAttemptAt: number | null
  lastSyncedAt: number | null
  lastError: string | null
  markedWarmAt: number | null
}

export interface Video {
  id: string
  accountId: number
  handle: string
  description: string
  postedAt: number
  duration: number | null
  coverFile: string | null
  views: number
  likes: number
  comments: number
  shares: number
  saves: number
}

export interface WarmupEntry {
  startedAt: number
  minutes: number
  videosWatched: number
  videosPartial: number
  likes: number
  comments: number
  follows: number
  saves: number
  searches: string
  notes: string
  warning: string
}

export interface WarmupSession extends WarmupEntry {
  id: number
  accountId: number
}

export interface Post {
  id: number
  accountId: number
  caption: string
  scheduledAt: number
  /** O vídeo fica só no celular que vai publicar. */
  videoFile: string | null
  videoName: string | null
  publishedAt: number | null
}

export interface WarmupRule {
  days: number
  minutes: number
  pauseDays: number
}

export interface FollowerSnapshot {
  accountId: number
  day: string
  followers: number
}
