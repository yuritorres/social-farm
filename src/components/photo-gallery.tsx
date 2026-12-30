import { ImagePlusIcon, StarIcon, Trash2Icon } from 'lucide-react'
import { type ReactNode, useRef, useState, useTransition } from 'react'
import { useRevalidator } from 'react-router'
import { addPhotosAction, deletePhotoAction, setMainPhotoAction } from '@/lib/actions'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PendingButton } from '@/components/pending-button'
import { PhotoPicker } from '@/components/photo-picker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { FieldError } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { settle, useAction } from '@/hooks/use-action'
import { edition } from '@/lib/edition'
import type { Photo } from '@/lib/types'
import { newPhotosSchema } from '@/schemas/persona'

interface PhotoTileProps {
  photo: Photo
  label: string
}

/** Miniatura que abre a foto grande, com as ações sobre ela. */
const PhotoTile = ({ photo, label }: PhotoTileProps): ReactNode => {
  const [open, setOpen] = useState(false)
  // O primeiro botão é o de excluir; o foco inicial fica na janela para ninguém apagar sem querer.
  const popup = useRef<HTMLDivElement>(null)
  const makeMain = useAction(() => setMainPhotoAction(photo.id))
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-label={`Ver ${label}`}
        className="relative block size-full rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <img src={`/media/${photo.file}`} alt="" className="photo-edge size-full rounded-md object-cover" />
        {photo.isMain && <Badge className="absolute bottom-1 left-1 px-1.5"><StarIcon className="fill-current" /><span className="sr-only">Principal</span></Badge>}
      </DialogTrigger>
      <DialogContent ref={popup} initialFocus={popup} className="sm:max-w-md">
        <DialogHeader><DialogTitle>{photo.isMain ? 'Foto principal' : 'Foto'}</DialogTitle></DialogHeader>
        <img src={`/media/${photo.file}`} alt="" className="photo-edge max-h-[70dvh] w-full rounded-lg bg-muted object-contain" />
        {makeMain.error && <FieldError>{makeMain.error}</FieldError>}
        <DialogFooter>
          <ConfirmDialog
            trigger={<Button variant="ghost"><Trash2Icon data-icon="inline-start" />Excluir foto</Button>}
            title="Excluir esta foto?"
            message={`A cópia guardada no painel é apagada. O arquivo original ${edition.device} continua onde está.`}
            confirmLabel="Excluir foto"
            action={() => deletePhotoAction(photo.id)}
            onDone={() => setOpen(false)}
          />
          {!photo.isMain && (
            <PendingButton variant="outline" pending={makeMain.pending} onClick={makeMain.run}>
              {!makeMain.pending && <StarIcon data-icon="inline-start" />}Usar como principal
            </PendingButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface PhotoGalleryProps {
  personaId: number
  photos: Photo[]
}

export const PhotoGallery = ({ personaId, photos }: PhotoGalleryProps): ReactNode => {
  const { revalidate } = useRevalidator()
  const [uploading, startUpload] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const upload = (files: File[]): void => {
    const input = { personaId, photos: files }
    // Confere antes de enviar, para não subir dezenas de megas à toa.
    const checked = newPhotosSchema.safeParse(input)
    setError(checked.success ? null : (checked.error.issues[0]?.message ?? 'Confira as fotos.'))
    if (!checked.success) return
    startUpload(async () => {
      const result = await settle(() => addPhotosAction(input))
      if (!result.ok) return setError(result.error)
      await revalidate()
    })
  }

  return (
    <Card>
      <CardHeader><CardTitle>Fotos</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="grid grid-cols-4 gap-2">
          {photos.map((photo, index) => (
            <li key={photo.id} className="aspect-4/5"><PhotoTile photo={photo} label={`foto ${index + 1}${photo.isMain ? ', principal' : ''}`} /></li>
          ))}
          <li className="aspect-4/5">
            <PhotoPicker aria-label="Adicionar fotos" title="Adicionar fotos" disabled={uploading} onPick={upload}>
              {uploading ? <Spinner /> : <ImagePlusIcon aria-hidden />}
            </PhotoPicker>
          </li>
        </ul>
        {error && <FieldError>{error}</FieldError>}
      </CardContent>
    </Card>
  )
}
