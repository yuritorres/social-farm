import { VideoIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLoaderData, useSearchParams } from 'react-router'
import { AccountList } from '@/components/account-list'
import { SegmentedFilter, SelectFilter } from '@/components/filters'
import { Page } from '@/components/page'
import { PersonaHeader } from '@/components/persona-header'
import { PhotoGallery } from '@/components/photo-gallery'
import { PostingStrip } from '@/components/posting-strip'
import { StatCard, StatGroup } from '@/components/stat'
import { SyncButton } from '@/components/sync-button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { VideoCard } from '@/components/video-card'
import { ViewsChart } from '@/components/views-chart'
import { periodOptions, pickOption, readPeriod, videoSortOptions } from '@/lib/filters'
import { formatCount, formatLastPost, formatPercent } from '@/lib/format'
import { engagementOf, hasMetrics as showsMetrics, postingDays, timesMedian } from '@/lib/metrics'
import { cn } from '@/lib/utils'
import type { Video } from '@/lib/types'
import type { PersonaOverview } from '@/server/overview'
import type { PersonaScreen } from '@/server/screens'

const STRIP_DAYS = 56

const videoRank: Record<string, (video: Video) => number> = {
  recentes: ({ postedAt }) => postedAt,
  views: ({ views }) => views,
  engajamento: (video) => engagementOf(video) ?? 0,
}

interface VideosProps {
  overview: PersonaOverview
  sort: string
}

const Videos = ({ overview, sort }: VideosProps): ReactNode => {
  const { videos, periodVideos } = overview
  const rank = videoRank[sort] ?? (({ postedAt }: Video): number => postedAt)
  const videosByAccount = Map.groupBy(videos, ({ accountId }) => accountId)
  return (
    <section>
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <h2 className="font-medium">Vídeos</h2>
        {periodVideos.length > 1 && <SelectFilter name="videos" label="Ordenar vídeos" value={sort} options={videoSortOptions} />}
      </div>
      {periodVideos.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><VideoIcon /></EmptyMedia>
            <EmptyTitle>{videos.length > 0 ? 'Nenhum vídeo postado neste período.' : 'Nenhum vídeo lido desta conta ainda.'}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(calc(50%-0.375rem),11.5rem),1fr))] gap-3">
          {periodVideos.toSorted((a, b) => rank(b) - rank(a)).map((video) => (
            <VideoCard key={video.id} video={video} times={timesMedian(video, videosByAccount.get(video.accountId) ?? [])} />
          ))}
        </div>
      )}
    </section>
  )
}

export const PersonaPage = (): ReactNode => {
  const { overview, warmups } = useLoaderData<PersonaScreen>()
  const [params] = useSearchParams()
  const period = readPeriod(params)
  const { persona, photos, accounts, videos, periodVideos, summary, followers, growth, lastPostedAt, portrait } = overview
  const hasMetrics = showsMetrics(accounts)

  return (
    <Page title={persona.name} parent={{ href: `/?dias=${period}`, label: 'Visão geral' }} actions={<SyncButton accounts={accounts} />}>
      <PersonaHeader persona={persona} portrait={portrait} warmups={warmups} currentPath={`/personas/${persona.id}`} />
      <div className={cn('grid items-start gap-6', hasMetrics && '@5xl/main:grid-cols-[minmax(0,1fr)_20rem]')}>
        {hasMetrics && (
          <div className="flex min-w-0 flex-col gap-4">
            <SegmentedFilter name="dias" label="Período" value={period} options={periodOptions} />
            <StatGroup className="@2xl/main:grid-cols-3 @3xl/main:grid-cols-5">
              <StatCard label="Seguidores" value={formatCount(followers)} change={growth} />
              <StatCard label="Vídeos postados" value={formatCount(summary.posts)} />
              <StatCard label="Views nos vídeos" value={formatCount(summary.views)} />
              <StatCard label="Mediana por vídeo" value={formatCount(summary.medianViews)} />
              <StatCard label="Engajamento" value={formatPercent(summary.engagement)} />
            </StatGroup>
            {periodVideos.length > 1 && summary.medianViews !== null && <ViewsChart videos={periodVideos} median={summary.medianViews} />}
            <Card>
              <CardHeader>
                <CardTitle><h2>Postagens nas últimas 8 semanas</h2></CardTitle>
                <CardAction className="text-muted-foreground">{formatLastPost(lastPostedAt)}</CardAction>
              </CardHeader>
              <CardContent><PostingStrip days={postingDays(videos, STRIP_DAYS)} className="h-10" /></CardContent>
            </Card>
          </div>
        )}
        <aside className={cn('grid min-w-0 items-start gap-4 @2xl/main:grid-cols-2', hasMetrics && '@5xl/main:grid-cols-1')}>
          <AccountList personaId={persona.id} accounts={accounts} />
          <PhotoGallery personaId={persona.id} photos={photos} />
          {persona.about && (
            <Card>
              <CardHeader><CardTitle><h2>Quem é</h2></CardTitle></CardHeader>
              <CardContent><p className="leading-relaxed whitespace-pre-line">{persona.about}</p></CardContent>
            </Card>
          )}
        </aside>
      </div>
      {hasMetrics && <Videos overview={overview} sort={pickOption(params, 'videos', videoSortOptions, 'recentes')} />}
    </Page>
  )
}
