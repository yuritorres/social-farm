import { type LoaderFunctionArgs, createBrowserRouter } from 'react-router'
import { loadScreen } from '@/lib/load-screen'
import { PageError, PanelError } from '@/pages/error'
import { HomePage } from '@/pages/home'
import { AppLayout } from '@/pages/layout'
import { NotFoundPage } from '@/pages/not-found'
import { PersonaPage } from '@/pages/persona'
import { PostsPage } from '@/pages/posts'
import { WarmupPage } from '@/pages/warmup'
import { WarmupAccountPage } from '@/pages/warmup-account'
import type { HomeScreen, PanelScreen, PersonaScreen, PostsScreen, WarmupAccountScreen, WarmupScreen } from '@/server/screens'

const searchOf = (request: Request): string => new URL(request.url).search

export const router = createBrowserRouter([
  {
    loader: ({ request }: LoaderFunctionArgs) => loadScreen<PanelScreen>('/painel', request.signal),
    Component: AppLayout,
    ErrorBoundary: PanelError,
    HydrateFallback: () => null,
    children: [
      {
        // Sem caminho próprio: serve para o erro de uma página aparecer sem perder a barra lateral.
        ErrorBoundary: PageError,
        children: [
          {
            index: true,
            loader: ({ request }: LoaderFunctionArgs) => loadScreen<HomeScreen>(`/inicio${searchOf(request)}`, request.signal),
            Component: HomePage,
          },
          {
            path: 'personas/:id',
            loader: ({ request, params }: LoaderFunctionArgs) =>
              loadScreen<PersonaScreen>(`/personas/${params.id}${searchOf(request)}`, request.signal),
            Component: PersonaPage,
          },
          {
            path: 'aquecimento',
            loader: ({ request }: LoaderFunctionArgs) => loadScreen<WarmupScreen>('/aquecimento', request.signal),
            Component: WarmupPage,
          },
          {
            path: 'aquecimento/:id',
            loader: ({ request, params }: LoaderFunctionArgs) =>
              loadScreen<WarmupAccountScreen>(`/aquecimento/${params.id}`, request.signal),
            Component: WarmupAccountPage,
          },
          {
            path: 'postagens',
            loader: ({ request }: LoaderFunctionArgs) => loadScreen<PostsScreen>('/postagens', request.signal),
            Component: PostsPage,
          },
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
])
