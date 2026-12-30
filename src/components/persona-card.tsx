import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Portrait } from '@/components/portrait'
import { PostingStrip } from '@/components/posting-strip'
import { Stat } from '@/components/stat'
import { Card } from '@/components/ui/card'
import { WarmupBadge } from '@/components/warmup-badge'
import { daysBetween } from '@/lib/dates'
import { accountLabel, formatCount, formatLastPost, formatPercent } from '@/lib/format'
import { hasMetrics as showsMetrics, postingDays } from '@/lib/metrics'
import type { PersonaOverview } from '@/server/overview'
import { cn } from '@/lib/utils'
import type { WarmupState } from '@/lib/warmup'

const STRIP_DAYS = 28
const SILENT_AFTER_DAYS = 3

interface PersonaCardProps {
  overview: PersonaOverview
  period: string
  /** A conta da persona que mais precisa de atenção. */
  warmup: WarmupState | null
}

export const PersonaCard = ({ overview, period, warmup }: PersonaCardProps): ReactNode => {
  const { persona, accounts, videos, summary, followers, growth, lastPostedAt, portrait } = overview
  const paused = persona.status === 'paused'
  const error = accounts.find(({ lastError }) => lastError)?.lastError ?? null
  const silent = lastPostedAt !== null && daysBetween(new Date(lastPostedAt * 1000), new Date()) >= SILENT_AFTER_DAYS
  const hasMetrics = showsMetrics(accounts)
  const status = paused ? 'Pausada' : accounts.length === 0 ? 'Sem conta ligada' : error ?? formatLastPost(lastPostedAt)

  return (
    <Card className="relative gap-4 px-4 transition-shadow duration-150 focus-within:ring-ring hover:ring-foreground/25">
      <div className="flex gap-4">
        <div className={cn('h-30 w-24 shrink-0 overflow-hidden rounded-lg', paused && 'opacity-60 grayscale')}>
          <Portrait personaId={persona.id} name={persona.name} file={portrait} className="rounded-lg" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <h2 className="line-clamp-2 text-base leading-tight font-semibold">
            <Link to={`/personas/${persona.id}?dias=${period}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">{persona.name}</Link>
          </h2>
          {accounts.map((account) => <p key={account.id} className="mt-0.5 max-w-full truncate text-muted-foreground">{accountLabel(account)}</p>)}
          {warmup && <WarmupBadge state={warmup} className="mt-auto" />}
        </div>
      </div>
      {/* A primeira coluna é mais larga para caber o crescimento ao lado dos seguidores. */}
      {hasMetrics && (
        <dl className="grid grid-cols-[1.4fr_1fr_1fr] gap-3">
          <Stat label="Seguidores" value={formatCount(followers)} change={growth} />
          <Stat label="Views/vídeo" value={formatCount(summary.medianViews)} />
          <Stat label="Engajamento" value={formatPercent(summary.engagement)} />
        </dl>
      )}
      {(hasMetrics || paused || accounts.length === 0) && (
        <div className="mt-auto flex flex-col gap-2">
          {hasMetrics && <PostingStrip days={postingDays(videos, STRIP_DAYS)} className="h-6" />}
          <p className={cn('line-clamp-2 text-muted-foreground', !paused && silent && 'text-attention', !paused && error && 'text-destructive')}>{status}</p>
        </div>
      )}
    </Card>
  )
}
