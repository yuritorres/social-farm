import type { ReactNode } from 'react'
import type { Account, Post } from '@/lib/types'

export interface PostVideo {
  file: string
  name: string
}

export interface VideoFieldProps {
  video: PostVideo | null
  onChange: (video: PostVideo) => void
}

export interface PublishPostProps {
  post: Post
  account: Pick<Account, 'platform' | 'handle'>
}

// Quem escolhe o vídeo e publica é o celular. O aplicativo Android troca este arquivo por `src/android/post-device.tsx`.

export const VideoField = (_props: VideoFieldProps): ReactNode => (
  <p className="text-sm text-muted-foreground">O vídeo é escolhido no aplicativo Android, que avisa na hora de publicar.</p>
)

export const PublishPost = (_props: PublishPostProps): ReactNode => null

export const ReminderNotice = (): ReactNode => null
