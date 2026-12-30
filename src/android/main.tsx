import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { openDatabase } from '@/android/db'
import { cleanVideos, syncReminders } from '@/android/reminders'
import { installServer } from '@/android/server'

const OPEN_WINDOW = '[role="dialog"], [role="alertdialog"], [role="listbox"]'

window.closeTopWindow = () => {
  if (!document.querySelector(OPEN_WINDOW)) return false
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
  return true
}

try {
  await openDatabase(() => wasmUrl)
  installServer()
  syncReminders()
  cleanVideos()
  // O roteador pede os dados assim que é importado, então só pode entrar depois do banco.
  await import('@/main')
} catch (error) {
  console.error(error)
  document.body.textContent = 'Não consegui abrir os dados da Social Farm. Feche o aplicativo e abra de novo.'
}
