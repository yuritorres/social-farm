import { UserRoundPlusIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLoaderData, useSearchParams } from 'react-router'
import { SegmentedFilter, SelectFilter } from '@/components/filters'
import { NewPersona } from '@/components/new-persona'
import { Page } from '@/components/page'
import { PersonaCard } from '@/components/persona-card'
import { StatCard, StatGroup } from '@/components/stat'
import { SyncButton } from '@/components/sync-button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { VideoCard } from '@/components/video-card'
import { periodOptions, personaSortOptions, pickOption, readPeriod, sortOverviews } from '@/lib/filters'
import { formatCount, formatPercent } from '@/lib/format'
import { hasMetrics, summarize, timesMedian } from '@/lib/metrics'
import type { PersonaOverview } from '@/server/overview'
import type { HomeScreen } from '@/server/screens'

const TITLE = 'Visão geral'
const TAB_TITLE = 'Social Farm'
const TOP_VIDEOS = 6

const NoPersonas = (): ReactNode => (
  <Empty className="border">
    <EmptyHeader>
      <EmptyMedia variant="icon"><UserRoundPlusIcon /></EmptyMedia>
      <EmptyTitle>Nenhuma persona ainda</EmptyTitle>
      <EmptyDescription>Cadastre a primeira com o rosto e as contas do TikTok ou do Instagram.</EmptyDescription>
    </EmptyHeader>
    <EmptyContent><NewPersona /></EmptyContent>
  </Empty>
)

interface TopVideosProps {
  overviews: PersonaOverview[]
}

const TopVideos = ({ overviews }: TopVideosProps): ReactNode => {
  const top = overviews
    .flatMap(({ persona, videos, periodVideos }) => periodVideos.map((video) => ({
      video,
      owner: persona.name,
      accountVideos: videos.filter(({ accountId }) => accountId === video.accountId),
    })))
    .toSorted((a, b) => b.video.views - a.video.views)
    .slice(0, TOP_VIDEOS)
  if (top.length === 0) return null
  return (
    <section>
      <h2 className="mb-3 font-medium">Vídeos com mais views</h2>
      <div className="grid grid-cols-2 gap-3 @xl/main:grid-cols-3 @5xl/main:grid-cols-6">
        {top.map(({ video, owner, accountVideos }) => (
          <VideoCard key={video.id} video={video} owner={owner} times={timesMedian(video, accountVideos)} />
        ))}
      </div>
    </section>
  )
}

export const HomePage = (): ReactNode => {
  const { personas } = useLoaderData<HomeScreen>()
  const [params] = useSearchParams()
  const period = readPeriod(params)
  const sort = pickOption(params, 'ordem', personaSortOptions, 'nome')
  const overviews = sortOverviews(personas.map(({ overview }) => overview), sort)
  if (overviews.length === 0) return <Page title={TITLE} tabTitle={TAB_TITLE}><NoPersonas /></Page>

  const warmupByPersona = new Map(personas.map(({ overview, warmup }) => [overview.persona.id, warmup]))
  const accounts = overviews.flatMap((overview) => overview.accounts).filter(({ platform }) => platform === 'tiktok')
  const total = summarize(overviews.flatMap(({ periodVideos }) => periodVideos))
  const followers = accounts.reduce((sum, account) => sum + (account.followers ?? 0), 0)

  return (
    <Page title={TITLE} tabTitle={TAB_TITLE} actions={<><SyncButton accounts={accounts} /><NewPersona /></>}>
      {hasMetrics(accounts) && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedFilter name="dias" label="Período" value={period} options={periodOptions} />
            <SelectFilter name="ordem" label="Ordenar personas" value={sort} options={personaSortOptions} />
          </div>
          <StatGroup>
            <StatCard label="Seguidores" value={formatCount(followers)} />
            <StatCard label="Vídeos postados" value={formatCount(total.posts)} />
            <StatCard label="Views nos vídeos" value={formatCount(total.views)} />
            <StatCard label="Engajamento" value={formatPercent(total.engagement)} />
          </StatGroup>
        </>
      )}
      <section aria-label="Personas" className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-4">
        {overviews.map((overview) => (
          <PersonaCard
            key={overview.persona.id}
            overview={overview}
            period={period}
            warmup={warmupByPersona.get(overview.persona.id) ?? null}
          />
        ))}
      </section>
      <TopVideos overviews={overviews} />
    </Page>
  )
}
