import { CheckIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { type ReactElement, type ReactNode, useId } from 'react'
import { useController } from 'react-hook-form'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DialogForm, FormDialog } from '@/components/form/form-dialog'
import { TextField, TextareaField } from '@/components/form/text-field'
import { useActionForm } from '@/components/form/use-action-form'
import { IconButton } from '@/components/icon-button'
import { PendingButton } from '@/components/pending-button'
import { VideoField } from '@/components/post-device'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAction } from '@/hooks/use-action'
import { deletePostAction, publishPostAction, savePostAction } from '@/lib/actions'
import { toDateTimeInput } from '@/lib/dates'
import { accountLabel } from '@/lib/format'
import type { Post } from '@/lib/types'
import { type SavePostInput, savePostSchema } from '@/schemas/post'
import type { PostsScreen } from '@/server/screens'

const HOUR_MS = 60 * 60 * 1000

type Accounts = PostsScreen['accounts']

const nextHour = (): Date => new Date(Math.ceil((Date.now() + 1) / HOUR_MS) * HOUR_MS)

const toFormValues = (accounts: Accounts, post?: Post): SavePostInput => ({
  id: post?.id ?? null,
  accountId: String(post?.accountId ?? accounts[0]?.id ?? ''),
  caption: post?.caption ?? '',
  scheduledAt: toDateTimeInput(post ? new Date(post.scheduledAt * 1000) : nextHour()),
  video: post?.videoFile ? { file: post.videoFile, name: post.videoName ?? 'Vídeo' } : null,
})

interface PostFormProps {
  accounts: Accounts
  post?: Post
  onSaved: () => void
}

const PostForm = ({ accounts, post, onSaved }: PostFormProps): ReactNode => {
  const id = useId()
  const form = useActionForm<SavePostInput, null>({
    schema: savePostSchema,
    defaultValues: toFormValues(accounts, post),
    action: savePostAction,
    onSuccess: onSaved,
  })
  const account = useController({ control: form.control, name: 'accountId' })
  const video = useController({ control: form.control, name: 'video' })
  const items = accounts.map((item) => ({ value: String(item.id), label: `${item.persona} · ${accountLabel(item)}` }))
  return (
    <DialogForm form={form} submitLabel={post ? 'Salvar' : 'Agendar'}>
      <Field data-invalid={account.fieldState.invalid}>
        <FieldLabel htmlFor={id}>Conta</FieldLabel>
        <Select items={items} value={String(account.field.value)} onValueChange={account.field.onChange}>
          <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{items.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
        </Select>
        <FieldError errors={[account.fieldState.error]} />
      </Field>
      <VideoField video={video.field.value} onChange={video.field.onChange} />
      <TextareaField control={form.control} name="caption" label="Legenda" placeholder="Texto e hashtags" />
      <TextField control={form.control} name="scheduledAt" label="Publicar em" type="datetime-local" />
    </DialogForm>
  )
}

interface SavePostProps {
  accounts: Accounts
  post?: Post
}

export const SavePost = ({ accounts, post }: SavePostProps): ReactNode => {
  const trigger: ReactElement = post
    ? <IconButton label="Editar postagem"><PencilIcon /></IconButton>
    : <Button><PlusIcon data-icon="inline-start" />Nova postagem</Button>
  return (
    <FormDialog title={post ? 'Editar postagem' : 'Nova postagem'} trigger={trigger}>
      {(close) => <PostForm accounts={accounts} post={post} onSaved={close} />}
    </FormDialog>
  )
}

interface PostActionProps {
  postId: number
}

export const MarkPublished = ({ postId }: PostActionProps): ReactNode => {
  const { pending, error, run } = useAction(() => publishPostAction(postId))
  return (
    <>
      <PendingButton variant="outline" pending={pending} onClick={run}>
        {!pending && <CheckIcon data-icon="inline-start" />}Já publiquei
      </PendingButton>
      {error && <FieldError>{error}</FieldError>}
    </>
  )
}

export const DeletePost = ({ postId }: PostActionProps): ReactNode => (
  <ConfirmDialog
    trigger={<IconButton label="Excluir postagem"><Trash2Icon /></IconButton>}
    title="Excluir esta postagem?"
    message="Ela sai da agenda e o aviso é cancelado. Nada muda na rede social."
    confirmLabel="Excluir postagem"
    action={() => deletePostAction(postId)}
  />
)
