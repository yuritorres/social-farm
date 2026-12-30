import { mkdirSync } from 'node:fs'
import path from 'node:path'

export const dataDir = process.env.UGC_DATA_DIR ?? path.join(process.cwd(), 'data')
export const mediaDir = path.join(dataDir, 'media')
const ytDlpNames: Partial<Record<NodeJS.Platform, string>> = { darwin: 'yt-dlp_macos', win32: 'yt-dlp.exe' }
export const ytDlpPath = path.join(process.cwd(), 'bin', 'yt-dlp', ytDlpNames[process.platform] ?? 'yt-dlp_linux')

export const ensureDataDirs = (): void => {
  mkdirSync(mediaDir, { recursive: true })
}
