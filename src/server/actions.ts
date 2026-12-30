import { nowInSeconds } from '@/lib/dates'
import type { Platform } from '@/lib/platform'
import { inTransaction } from '@/server/db'
import { removeMedia, savePhoto } from '@/server/media'
import { type Result, failure, success } from '@/lib/result'
import {
  deleteAccount, deletePersona, deletePhoto, deletePost, deleteWarmup, findAccountOwner, getAccount, getPersona, insertAccount,
  insertPersona, insertPhoto, insertPost, insertWarmup, listPhotos, listPosts, markPostPublished, setMainPhoto, setMarkedWarm, updatePersona, updatePost, updateWarmup,
  updateWarmupRule,
} from '@/server/store'
import { validate } from '@/server/validate'
import { type NewAccountInput, newAccountSchema } from '@/schemas/account'
import { idSchema } from '@/schemas/id'
import {
  type EditPersonaInput, type NewPersonaInput, type NewPhotosInput, editPersonaSchema, newPersonaSchema, newPhotosSchema,
} from '@/schemas/persona'
import { type SavePostInput, savePostSchema } from '@/schemas/post'
import { type SaveWarmupInput, type WarmupRuleInput, saveWarmupSchema, warmupRuleSchema } from '@/schemas/warmup'

const PERSONA_GONE = 'Essa persona não existe mais.'
const POST_GONE = 'Essa postagem não existe mais.'
const PHOTO_GONE = 'Essa foto não existe mais.'

/** Salva todas as fotos ou nenhuma. */
const savePhotos = async (photos: File[]): Promise<Result<string[]>> => {
  const results = await Promise.all(photos.map(savePhoto))
  const files = results.flatMap((result) => (result.ok ? [result.value] : []))
  const failed = results.find((result) => !result.ok)
  if (!failed) return success(files)
  await removeMedia(files)
  return failure(failed.error, 'photos')
}

/** Cada combinação de rede e @ pertence a uma persona só. */
const checkHandleIsFree = (handle: string, platform: Platform, field = 'handle'): Result<string> => {
  const owner = findAccountOwner(handle, platform)
  return owner ? failure(`@${handle} já está ligada a ${owner}.`, field) : success(handle)
}

export const createPersonaAction = async (input: NewPersonaInput): Promise<Result<number>> => {
  const fields = validate(newPersonaSchema, input)
  if (!fields.ok) return fields
  const { name, about, handle, instagramHandle } = fields.value
  if (handle) {
    const free = checkHandleIsFree(handle, 'tiktok')
    if (!free.ok) return free
  }
  if (instagramHandle) {
    const free = checkHandleIsFree(instagramHandle, 'instagram', 'instagramHandle')
    if (!free.ok) return free
  }

  const photos = await savePhotos(fields.value.photos)
  if (!photos.ok) return photos

  try {
    const personaId = inTransaction(() => {
      const id = insertPersona(name, about)
      for (const file of photos.value) insertPhoto(id, file)
      if (handle) insertAccount(id, handle, 'tiktok')
      if (instagramHandle) insertAccount(id, instagramHandle, 'instagram')
      return id
    })
    return success(personaId)
  } catch (error) {
    await removeMedia(photos.value)
    throw error
  }
}

export const updatePersonaAction = async (input: EditPersonaInput): Promise<Result<null>> => {
  const fields = validate(editPersonaSchema, input)
  if (!fields.ok) return fields
  const { id, name, about, status } = fields.value
  if (!getPersona(id)) return failure(PERSONA_GONE)
  updatePersona(id, name, about, status)
  return success(null)
}

export const deletePersonaAction = async (id: number): Promise<Result<null>> => {
  await removeMedia(deletePersona(idSchema.parse(id)))
  return success(null)
}

export const addAccountAction = async (input: NewAccountInput): Promise<Result<null>> => {
  const fields = validate(newAccountSchema, input)
  if (!fields.ok) return fields
  const { personaId, handle, platform } = fields.value
  if (!getPersona(personaId)) return failure(PERSONA_GONE)
  const free = checkHandleIsFree(handle, platform)
  if (!free.ok) return free
  insertAccount(personaId, handle, platform)
  return success(null)
}

export const deleteAccountAction = async (id: number): Promise<Result<null>> => {
  await removeMedia(deleteAccount(idSchema.parse(id)))
  return success(null)
}

export const addPhotosAction = async (input: NewPhotosInput): Promise<Result<null>> => {
  const fields = validate(newPhotosSchema, input)
  if (!fields.ok) return fields
  const { personaId } = fields.value
  if (!getPersona(personaId)) return failure(PERSONA_GONE)
  const photos = await savePhotos(fields.value.photos)
  if (!photos.ok) return photos
  for (const file of photos.value) insertPhoto(personaId, file)
  return success(null)
}

export const setMainPhotoAction = async (id: number): Promise<Result<null>> => {
  const photo = listPhotos().find((candidate) => candidate.id === id)
  if (!photo) return failure(PHOTO_GONE)
  setMainPhoto(photo)
  return success(null)
}

export const deletePhotoAction = async (id: number): Promise<Result<null>> => {
  const photo = listPhotos().find((candidate) => candidate.id === id)
  if (!photo) return failure(PHOTO_GONE)
  deletePhoto(photo)
  await removeMedia([photo.file])
  return success(null)
}

export const saveWarmupAction = async (input: SaveWarmupInput): Promise<Result<null>> => {
  const fields = validate(saveWarmupSchema, input)
  if (!fields.ok) return fields
  const { accountId, sessionId, ...entry } = fields.value
  if (!getAccount(accountId)) return failure('Essa conta não existe mais.')
  const saved = sessionId === null ? insertWarmup(accountId, entry) : updateWarmup(sessionId, entry)
  if (!saved) return failure('Esta conta já tem um aquecimento nesse horário.', 'startedAt')
  return success(null)
}

export const deleteWarmupAction = async (id: number): Promise<Result<null>> => {
  deleteWarmup(idSchema.parse(id))
  return success(null)
}

export const markWarmAction = async (accountId: number, warm: boolean): Promise<Result<null>> => {
  setMarkedWarm(idSchema.parse(accountId), warm ? nowInSeconds() : null)
  return success(null)
}

export const updateWarmupRuleAction = async (input: WarmupRuleInput): Promise<Result<null>> => {
  const rule = validate(warmupRuleSchema, input)
  if (!rule.ok) return rule
  updateWarmupRule(rule.value)
  return success(null)
}

export const savePostAction = async (input: SavePostInput): Promise<Result<null>> => {
  const fields = validate(savePostSchema, input)
  if (!fields.ok) return fields
  const { id, video, ...rest } = fields.value
  if (!getAccount(rest.accountId)) return failure('Essa conta não existe mais.', 'accountId')
  const current = id === null ? null : listPosts().find((post) => post.id === id)
  if (current === undefined) return failure(POST_GONE)
  if (current && current.publishedAt !== null) return failure('Essa postagem já foi publicada.')
  // Corrigir a legenda de uma postagem atrasada não obriga a mudar o horário.
  if (rest.scheduledAt !== current?.scheduledAt && rest.scheduledAt <= nowInSeconds())
    return failure('Escolha um horário que ainda não passou.', 'scheduledAt')
  const entry = { ...rest, videoFile: video?.file ?? null, videoName: video?.name ?? null }
  if (current) updatePost(current.id, entry)
  else insertPost(entry)
  return success(null)
}

export const publishPostAction = async (id: number): Promise<Result<null>> => {
  if (!listPosts().some((post) => post.id === id)) return failure(POST_GONE)
  markPostPublished(id, nowInSeconds())
  return success(null)
}

export const deletePostAction = async (id: number): Promise<Result<null>> => {
  deletePost(idSchema.parse(id))
  return success(null)
}
