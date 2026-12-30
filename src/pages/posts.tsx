import { CalendarClockIcon, FilmIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLoaderData } from 'react-router'
import { Page } from '@/components/page'
import { PublishPost, ReminderNotice } from '@/components/post-device'
import { DeletePost, MarkPublished, SavePost } from '@/components/post-dialogs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { nowInSeconds } from '@/lib/dates'
import { accountLabel, formatPostDate, formatTime } from '@/lib/format'
import type { Post } from '@/lib/types'
import type { PostsScreen } from '@/server/screens'

const TITLE = 'Postagens'

const formatMoment = (seconds: number): string => `${formatPostDate(seconds)}, ${formatTime(seconds)}`

interface PostRowProps {
  post: Post
  accounts: PostsScreen['accounts']
}

const PostRow = ({ post, accounts }: PostRowProps): ReactNode => {
  const account = accounts.find(({ id }) => id === post.accountId)
  if (!account) return null
  const late = post.publishedAt === null && post.scheduledAt <= nowInSeconds()
  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
            {formatMoment(post.publishedAt ?? post.scheduledAt)}
            {post.publishedAt !== null && <Badge variant="secondary">Publicada</Badge>}
            {late && <Badge variant="destructive">Falta publicar</Badge>}
          </p>
          <p className="truncate text-muted-foreground">{account.persona} · {accountLabel(account)}</p>
        </div>
        <div className="flex shrink-0">
          {post.publishedAt === null && <SavePost accounts={accounts} post={post} />}
          <DeletePost postId={post.id} />
        </div>
      </div>
      {post.caption && <p className="line-clamp-3 whitespace-pre-line">{post.caption}</p>}
      {post.publishedAt === null && (
        <>
          <p className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <FilmIcon aria-hidden className="size-4 shrink-0" /><span className="truncate">{post.videoFile ? post.videoName : 'Sem vídeo'}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <PublishPost post={post} account={account} />
            <MarkPublished postId={post.id} />
          </div>
        </>
      )}
    </li>
  )
}

export const PostsPage = (): ReactNode => {
  const { posts, accounts } = useLoaderData<PostsScreen>()
  const canCreate = accounts.length > 0
  return (
    <Page title={TITLE} actions={canCreate && <SavePost accounts={accounts} />}>
      <ReminderNotice />
      {posts.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><CalendarClockIcon /></EmptyMedia>
            <EmptyTitle>Nenhuma postagem agendada</EmptyTitle>
            <EmptyDescription>
              {canCreate ? 'Escolha a conta, o vídeo, a legenda e o horário.' : 'Ligue uma conta a uma persona para agendar.'}
            </EmptyDescription>
          </EmptyHeader>
          {!canCreate && <EmptyContent><Button nativeButton={false} render={<Link to="/" />}>Ver personas</Button></EmptyContent>}
        </Empty>
      ) : (
        <Card className="py-0">
          <ul aria-label="Postagens" className="divide-y">{posts.map((post) => <PostRow key={post.id} post={post} accounts={accounts} />)}</ul>
        </Card>
      )}
    </Page>
  )
}
