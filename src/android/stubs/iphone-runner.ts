import type { PhoneAccount } from '@/lib/iphone'
import type { WarmupOverview } from '@/server/warmup-overview'

/** O Android só registra aquecimentos feitos à mão, então nenhuma conta fica disponível para sessão automática. */
export const phoneAccount = ({ account }: WarmupOverview): PhoneAccount => ({
  id: account.id, platform: account.platform, handle: account.handle, reason: 'Indisponível no Android', today: 0,
})

export const phoneSupported = false
