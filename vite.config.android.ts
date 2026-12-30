import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { type Plugin, normalizePath } from 'vite'
import { defineConfig } from 'vitest/config'

const fromRoot = (...parts: string[]): string => normalizePath(path.resolve(import.meta.dirname, ...parts))

/** Módulos que dependem do Mac e o que entra no lugar deles no aplicativo. */
const replacements: Record<string, string> = {
  '@/lib/edition': 'android/edition.ts',
  '@/server/db': 'android/db.ts',
  '@/server/media': 'android/media.ts',
  '@/server/iphone-runner': 'android/stubs/iphone-runner.ts',
  '@/components/backup': 'android/backup.tsx',
  '@/components/phone-queue': 'android/stubs/phone-queue.tsx',
  '@/components/phone-session': 'android/stubs/phone-session.tsx',
  '@/components/phone-status': 'android/stubs/phone-status.tsx',
  '@/components/post-device': 'android/post-device.tsx',
  '@/components/sync-button': 'android/stubs/sync-button.tsx',
}

const androidEntry = (): Plugin => ({
  name: 'ugc-entrada-android',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('/src/main.tsx', '/src/android/main.tsx') },
})

export default defineConfig({
  plugins: [androidEntry(), react(), tailwindcss()],
  resolve: {
    alias: [
      ...Object.entries(replacements).map(([from, to]) => ({ find: new RegExp(`^${from}$`), replacement: fromRoot('src', to) })),
      { find: '@', replacement: fromRoot('src') },
    ],
  },
  build: { outDir: 'android/app/src/main/assets/web', emptyOutDir: true, target: 'chrome120', chunkSizeWarningLimit: 1500 },
  test: { include: ['src/android/**/*.test.{ts,tsx}'] },
})
