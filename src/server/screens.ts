import type { PhoneAccount } from '@/lib/iphone'
import type { Account, Post, WarmupRule } from '@/lib/types'
import type { WarmupState } from '@/lib/warmup'
import { phoneAccount, phoneSupported } from '@/server/iphone-runner'
import { type Navigation, getNavigation } from '@/server/navigation'
import { type PersonaOverview, listOverviews, listStaleAccountIds } from '@/server/overview'
import { listAccounts, listPersonas, listPosts } from '@/server/store'
import { type WarmupOverview, listWarmups, needsWarmupToday } from '@/server/warmup-overview'

// O que cada tela recebe. Tudo aqui vira JSON, então nada de Date ou Map.

export interface PanelScreen {
  navigation: Navigation
  staleAccountIds: number[]
}

export const panelScreen = (): PanelScreen => ({ navigation: getNavigation(), staleAccountIds: listStaleAccountIds() })

export interface HomeScreen {
  personas: {
    overview: PersonaOverview
    /** A conta da persona que mais precisa de atenção. */
    warmup: WarmupState | null
  }[]
}

export const homeScreen = (days: number | null): HomeScreen => {
  const { warmups } = listWarmups()
  return {
    personas: listOverviews(days).map((overview) => ({
      overview,
      // A lista vem com a conta mais urgente primeiro.
      warmup: warmups.find(({ persona }) => persona.id === overview.persona.id)?.assessment.state ?? null,
    })),
  }
}

export interface PersonaScreen {
  overview: PersonaOverview
  warmups: WarmupOverview[]
}

export const personaScreen = (id: string, days: number | null): PersonaScreen | null => {
  const overview = listOverviews(days).find(({ persona }) => String(persona.id) === id)
  if (!overview) return null
  return { overview, warmups: listWarmups().warmups.filter(({ persona }) => persona.id === overview.persona.id) }
}

export interface WarmupScreen {
  rule: WarmupRule
  warmups: WarmupOverview[]
  /** Quantas contas ainda falta aquecer hoje. */
  pendingToday: number
  phoneAccounts: PhoneAccount[]
  /** Este computador consegue controlar um iPhone. */
  phoneSupported: boolean
}

export const warmupScreen = (): WarmupScreen => {
  const { rule, warmups } = listWarmups()
  return {
    rule, warmups, pendingToday: warmups.filter(needsWarmupToday).length, phoneAccounts: warmups.map(phoneAccount),
    phoneSupported,
  }
}

export interface WarmupAccountScreen {
  rule: WarmupRule
  warmup: WarmupOverview
  /** Todas as contas da mesma persona, inclusive esta. */
  personaWarmups: WarmupOverview[]
}

export const warmupAccountScreen = (id: string): WarmupAccountScreen | null => {
  const { rule, warmups } = listWarmups()
  const warmup = warmups.find(({ account }) => String(account.id) === id)
  if (!warmup) return null
  return { rule, warmup, personaWarmups: warmups.filter(({ persona }) => persona.id === warmup.persona.id) }
}

export interface PostsScreen {
  posts: Post[]
  accounts: (Pick<Account, 'id' | 'platform' | 'handle'> & { persona: string })[]
}

export const postsScreen = (): PostsScreen => {
  const names = new Map(listPersonas().map(({ id, name }) => [id, name]))
  return {
    posts: listPosts(),
    accounts: listAccounts().map(({ id, platform, handle, personaId }) =>
      ({ id, platform, handle, persona: names.get(personaId) ?? '' })),
  }
}
