import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { ensureDataDirs, mediaDir } from '@/server/paths'
import { type Result, failure, success } from '@/lib/result'

const run = promisify(execFile)

const PHOTO_MAX_SIZE = 1600
const MEDIA_NAME = /^[\w-]+\.(jpg|png|webp)$/

const extensionByType: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export const contentTypeByExtension: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export const isMediaName = (name: string): boolean => MEDIA_NAME.test(name)

export const readMedia = (name: string): Promise<Buffer> => readFile(path.join(mediaDir, name))

export const removeMedia = async (names: string[]): Promise<void> => {
  await Promise.all(names.filter(isMediaName).map((name) => rm(path.join(mediaDir, name), { force: true })))
}

const isMac = process.platform === 'darwin'
const PHOTO_FORMATS = isMac ? 'JPG, PNG, WebP ou HEIC' : 'JPG, PNG ou WebP'

/** O sips do macOS também lê HEIC, o formato padrão das fotos do iPhone. O sharp, usado no Windows, não lê. */
const convertPhoto = async (source: string, target: string): Promise<void> => {
  if (isMac) {
    await run('/usr/bin/sips', [
      '--setProperty', 'format', 'jpeg',
      '--setProperty', 'formatOptions', '88',
      '--resampleHeightWidthMax', String(PHOTO_MAX_SIZE),
      source, '--out', target,
    ])
    return
  }
  const { default: sharp } = await import('sharp')
  // Lê para a memória: com o caminho, o sharp mantém o arquivo aberto e o Windows não deixa apagar a pasta.
  await sharp(await readFile(source))
    .rotate()
    .resize({ width: PHOTO_MAX_SIZE, height: PHOTO_MAX_SIZE, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' })
    .jpeg({ quality: 88 })
    .toFile(target)
}

export const savePhoto = async (photo: File): Promise<Result<string>> => {
  ensureDataDirs()
  const name = `foto-${randomUUID()}.jpg`
  const workDir = await mkdtemp(path.join(tmpdir(), 'ugc-foto-'))
  try {
    const source = path.join(workDir, 'original')
    await writeFile(source, Buffer.from(await photo.arrayBuffer()))
    await convertPhoto(source, path.join(mediaDir, name))
    await readMedia(name)
    return success(name)
  } catch (error) {
    console.error(`Falha ao salvar a foto ${photo.name}`, error)
    return failure(`Não consegui abrir "${photo.name}". Use uma imagem ${PHOTO_FORMATS}.`)
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
}

interface RemoteImage {
  content: Buffer
  extension: string
}

const fetchImage = async (url: string, label: string): Promise<RemoteImage | null> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: 'no-store' })
  const type = response.headers.get('content-type')?.split(';')[0] ?? ''
  const extension = extensionByType[type]
  if (!response.ok || !extension) {
    console.warn(`Imagem ${label} ignorada (HTTP ${response.status}, ${type || 'sem tipo'})`)
    return null
  }
  return { content: Buffer.from(await response.arrayBuffer()), extension }
}

const saveRemoteImage = async (url: string, label: string, toBaseName: (content: Buffer) => string): Promise<string | null> => {
  ensureDataDirs()
  try {
    const image = await fetchImage(url, label)
    if (!image) return null
    const name = `${toBaseName(image.content)}.${image.extension}`
    await writeFile(path.join(mediaDir, name), image.content)
    return name
  } catch (error) {
    console.warn(`Falha ao baixar a imagem ${label}`, error)
    return null
  }
}

/** Os links de imagem do TikTok expiram em horas, então a cópia local é a que o painel mostra. */
export const downloadImage = (url: string, baseName: string): Promise<string | null> =>
  saveRemoteImage(url, baseName, () => baseName)

/** O nome muda junto com a foto; com o mesmo nome, a tela aberta continuaria mostrando a antiga. */
export const downloadAvatar = (url: string, accountId: number): Promise<string | null> =>
  saveRemoteImage(url, `perfil-${accountId}`, (content) =>
    `perfil-${accountId}-${createHash('sha256').update(content).digest('hex').slice(0, 12)}`,
  )
