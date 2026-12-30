import { native, toBase64 } from '@/android/native'
import { type Result, failure, success } from '@/lib/result'

const PHOTO_MAX_SIZE = 1600
const JPEG_QUALITY = 0.88

export const removeMedia = async (names: string[]): Promise<void> => {
  for (const name of names) native().removeMedia(name)
}

const toJpeg = async (photo: File): Promise<Uint8Array> => {
  const image = await createImageBitmap(photo)
  try {
    const scale = Math.min(1, PHOTO_MAX_SIZE / Math.max(image.width, image.height))
    const canvas = new OffscreenCanvas(Math.round(image.width * scale), Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('O WebView não abriu o canvas')
    // JPEG não tem transparência: sem o fundo, um PNG recortado ficaria preto.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY })
    return new Uint8Array(await blob.arrayBuffer())
  } finally {
    image.close()
  }
}

export const savePhoto = async (photo: File): Promise<Result<string>> => {
  const name = `foto-${crypto.randomUUID()}.jpg`
  try {
    if (!native().writeMedia(name, toBase64(await toJpeg(photo)))) throw new Error('O Android não gravou a foto')
    return success(name)
  } catch (error) {
    console.error(`Falha ao salvar a foto ${photo.name}`, error)
    return failure(`Não consegui salvar "${photo.name}". Use uma imagem JPG, PNG ou WebP.`)
  }
}
