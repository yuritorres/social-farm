import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { getRequestListener } from '@hono/node-server'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { type Connect, type Plugin, isRunnableDevEnvironment, normalizePath } from 'vite'
import { defineConfig } from 'vitest/config'

// Os padrões do Vite usam barra normal; com a do Windows, `data/` deixaria de ser bloqueada.
const fromRoot = (...parts: string[]): string => normalizePath(path.resolve(import.meta.dirname, ...parts))

interface ServerModule {
  app: { fetch: (request: Request) => Response | Promise<Response> }
}

const SERVER_PATHS = /^\/(api|media)\//

const mountServer = (middlewares: Connect.Server, load: () => Promise<ServerModule>): void => {
  const listener = getRequestListener(async (request) => {
    try {
      return await (await load()).app.fetch(request)
    } catch (error) {
      console.error('O servidor do painel não carregou', error)
      return new Response(null, { status: 500 })
    }
  }, { overrideGlobalObjects: false })
  middlewares.use((request, response, next) => {
    if (SERVER_PATHS.test(request.url ?? '')) listener(request, response).catch(next)
    else next()
  })
}

/** Roda `src/server/` no mesmo processo e na mesma porta da tela, tanto em `pnpm dev` quanto em `pnpm start`. */
const panelServer = (): Plugin => ({
  name: 'ugc-servidor',
  configureServer: ({ middlewares, environments: { ssr } }) => {
    // O Vite recarrega aqui só o que mudou, então editar o servidor não exige reiniciar o painel.
    mountServer(middlewares, () => {
      if (!isRunnableDevEnvironment(ssr)) throw new Error('O ambiente de servidor do Vite não executa módulos')
      return ssr.runner.import<ServerModule>('/src/server/app.ts')
    })
  },
  configurePreviewServer: ({ middlewares }) => {
    mountServer(middlewares, () => import(pathToFileURL(fromRoot('dist/server/app.js')).href))
  },
})

/** A fila do iPhone usa o shell e ferramentas do macOS. No Linux, a ponte ainda roda com um `iph` de mentira. */
const macOnlyTests: string[] = {
  darwin: [],
  win32: ['src/server/{iphone,instagram}-*.test.ts'],
}[process.platform as string] ?? ['src/server/iphone-{queue,resume,retry,runner}.test.ts']

const address = { host: '127.0.0.1', port: 4477, strictPort: true }

export default defineConfig({
  plugins: [react(), tailwindcss(), panelServer()],
  resolve: { alias: { '@': fromRoot('src') } },
  server: {
    ...address,
    // O banco e as imagens mudam o tempo todo e não fazem parte do código.
    watch: { ignored: ['data', 'bin', 'outputs', 'dist'].map((folder) => fromRoot(folder, '**')) },
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', fromRoot('data', '**')] },
  },
  preview: address,
  build: { outDir: 'dist/client', chunkSizeWarningLimit: 1500 },
  test: { include: ['src/**/*.test.{ts,tsx}'], exclude: ['src/android/**', 'node_modules/**', ...macOnlyTests] },
})
