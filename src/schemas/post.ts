import { z } from 'zod'
import { idSchema } from '@/schemas/id'

/** `id` null cria uma postagem; preenchido, edita. */
export const savePostSchema = z.object({
  id: idSchema.nullable(),
  accountId: z.coerce.number<string | number>('Escolha a conta.').int().positive('Escolha a conta.'),
  caption: z.string().trim().max(2200, 'Use até 2.200 letras.'),
  /** Entra como `2026-12-28T13:00`, no horário deste aparelho, e sai em segundos. */
  scheduledAt: z.string('Informe o dia e a hora.')
    .transform((value) => Math.floor(new Date(value).getTime() / 1000))
    .refine(Number.isFinite, 'Informe o dia e a hora.'),
  video: z.object({
    file: z.string().regex(/^video-[\w-]+\.(mp4|mov|webm)$/),
    name: z.string().max(300),
  }).nullable(),
})

export type SavePostInput = z.input<typeof savePostSchema>
