import { useState, useTransition } from 'react'
import { useRevalidator } from 'react-router'
import { edition } from '@/lib/edition'
import { type Result, failure } from '@/lib/result'

/** Queda de conexão ou erro no servidor também viram uma falha que a tela sabe mostrar. */
export const settle = async <T,>(work: () => Promise<Result<T>>): Promise<Result<T>> => {
  try {
    return await work()
  } catch (error) {
    console.error(error)
    return failure(edition.unexpectedError)
  }
}

interface ActionState {
  pending: boolean
  error: string | null
  run: () => void
}

/** Para botões que chamam uma ação do servidor sem formulário. Continua pendente até a tela receber os dados novos. */
export const useAction = <T,>(action: () => Promise<Result<T>>, onSuccess?: (value: T) => void): ActionState => {
  const { revalidate } = useRevalidator()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const run = (): void => {
    setError(null)
    startTransition(async () => {
      const result = await settle(action)
      if (!result.ok) return setError(result.error)
      onSuccess?.(result.value)
      await revalidate()
    })
  }
  return { pending, error, run }
}
