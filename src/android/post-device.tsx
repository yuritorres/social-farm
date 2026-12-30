import { BellOffIcon, FilmIcon, SendIcon } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { native } from '@/android/native'
import type { PublishPostProps, VideoFieldProps } from '@/components/post-device'
import { PendingButton } from '@/components/pending-button'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldTitle } from '@/components/ui/field'
import { platforms } from '@/lib/platform'

export const VideoField = ({ video, onChange }: VideoFieldProps): ReactNode => {
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => () => {
    delete window.onVideoPicked
  }, [])

  const pick = (): void => {
    setPicking(true)
    setError(null)
    window.onVideoPicked = (result) => {
      setPicking(false)
      setError(result.error)
      if (result.video) onChange(result.video)
    }
    native().pickVideo()
  }

  return (
    <Field>
      <FieldTitle>Vídeo</FieldTitle>
      <PendingButton type="button" variant="outline" pending={picking} onClick={pick} className="min-w-0 justify-start">
        {!picking && <FilmIcon data-icon="inline-start" />}
        <span className="truncate">{picking ? 'Copiando o vídeo…' : (video?.name ?? 'Escolher vídeo')}</span>
      </PendingButton>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

/** O aplicativo da rede publica na conta que estiver aberta nele, então o @ aparece antes de sair daqui. */
export const PublishPost = ({ post, account }: PublishPostProps): ReactNode => {
  const [open, setOpen] = useState(false)
  const { name } = platforms[account.platform]
  const { videoFile, caption } = post
  if (!videoFile) return null
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button><SendIcon data-icon="inline-start" />Publicar</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Publicar como @{account.handle}?</AlertDialogTitle>
          <AlertDialogDescription>
            Confira no {name} se esta é a conta aberta. O vídeo já vai carregado{caption ? ' e a legenda fica copiada: é só colar' : ''}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button onClick={() => {
            setOpen(false)
            native().publishPost(videoFile, account.platform, caption)
          }}>Abrir {name}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export const ReminderNotice = (): ReactNode => {
  const [allowed, setAllowed] = useState(() => native().remindersAllowed())
  useEffect(() => {
    const check = (): void => setAllowed(native().remindersAllowed())
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  if (allowed) return null
  return (
    <Field orientation="horizontal" className="rounded-lg border p-3">
      <BellOffIcon aria-hidden className="size-4 shrink-0 text-attention" />
      <FieldDescription className="flex-1">As notificações estão desligadas. Sem elas, o aplicativo não avisa na hora de postar.</FieldDescription>
      <Button variant="outline" onClick={() => native().openReminderSettings()}>Ativar</Button>
    </Field>
  )
}
