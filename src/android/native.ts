/** Métodos que `MainActivity.java` oferece à tela. Bytes viajam em base64 porque a ponte só aceita texto. */
export interface NativeBridge {
  readDatabase: () => string | null
  writeDatabase: (base64: string) => boolean
  writeMedia: (name: string, base64: string) => boolean
  removeMedia: (name: string) => void
  /** Abrem a tela de arquivos do Android. O resultado chega em `window.onBackupResult`. */
  exportBackup: () => void
  restoreBackup: () => void
  /** Copia o vídeo para o aplicativo. O resultado chega em `window.onVideoPicked`. */
  pickVideo: () => void
  /** Copia a legenda e abre o aplicativo da rede com o vídeo. */
  publishPost: (videoFile: string, platform: string, caption: string) => void
  /** Troca todos os avisos agendados por estes, um JSON de `Reminder[]`. */
  scheduleReminders: (json: string) => void
  /** Apaga as cópias de vídeo que não estão nesta lista, um JSON de nomes. */
  keepVideos: (json: string) => void
  remindersAllowed: () => boolean
  openReminderSettings: () => void
}

export interface Reminder {
  id: number
  /** Em milissegundos. */
  at: number
  title: string
  text: string
}

export interface PickedVideo {
  /** Null quando a pessoa desistiu ou a cópia falhou. */
  video: { file: string; name: string } | null
  error: string | null
}

export interface BackupResult {
  /** Vazio quando a pessoa desistiu na tela de arquivos. */
  message: string
  ok: boolean
}

declare global {
  interface Window {
    SocialFarmNative?: NativeBridge
    onVideoPicked?: (result: PickedVideo) => void
    onBackupResult?: (result: BackupResult) => void
    /** Devolve true quando o botão voltar só precisou fechar uma janela. */
    closeTopWindow?: () => boolean
  }
}

export const native = (): NativeBridge => {
  if (!window.SocialFarmNative) throw new Error('A ponte do Android não está disponível')
  return window.SocialFarmNative
}

// Em pedaços: passar uma foto inteira como argumentos estoura a pilha.
const CHUNK = 0x8000

export const toBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (let start = 0; start < bytes.length; start += CHUNK) binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK))
  return btoa(binary)
}

export const fromBase64 = (base64: string): Uint8Array =>
  Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
