import { UnplugIcon } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'
import { isRouteErrorResponse, useRevalidator, useRouteError } from 'react-router'
import { Page } from '@/components/page'
import { PendingButton } from '@/components/pending-button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { edition } from '@/lib/edition'
import { NotFoundPage } from '@/pages/not-found'

const LoadFailure = (): ReactNode => {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()
  useEffect(() => console.error(error), [error])
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon"><UnplugIcon /></EmptyMedia>
        <EmptyTitle>Não consegui abrir esta página.</EmptyTitle>
        <EmptyDescription>{edition.loadFailure}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><PendingButton pending={state === 'loading'} onClick={() => void revalidate()}>Tentar de novo</PendingButton></EmptyContent>
    </Empty>
  )
}

/** Erro de uma página: a barra lateral continua na tela. */
export const PageError = (): ReactNode => {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />
  return <Page title="Erro ao abrir"><LoadFailure /></Page>
}

/** Erro do painel inteiro, quando nem a barra lateral carregou. */
export const PanelError = (): ReactNode => (
  <main className="flex min-h-svh"><title>Social Farm</title><LoadFailure /></main>
)
