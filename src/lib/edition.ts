/** O que muda entre o painel do computador e o aplicativo Android, que troca este arquivo por `src/android/edition.ts`. */
export interface Edition {
  /** Lê perfis públicos do TikTok. Depende do yt-dlp. */
  readsTikTok: boolean
  unexpectedError: string
  loadFailure: string
  /** Completa "O arquivo original … continua onde está." */
  device: string
}

export const edition: Edition = {
  readsTikTok: true,
  unexpectedError: 'Não consegui concluir. Veja o terminal do painel e tente de novo.',
  loadFailure: 'Confira se o painel continua rodando no terminal.',
  device: 'no seu computador',
}
