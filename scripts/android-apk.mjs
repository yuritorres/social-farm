// Compila o aplicativo Android. O Gradle tem um executável para o Windows e outro para os demais.
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const windows = process.platform === 'win32'
const { status } = spawnSync(windows ? 'gradlew.bat' : './gradlew', ['assembleDebug'], {
  cwd: path.join(import.meta.dirname, '..', 'android'), stdio: 'inherit', shell: windows,
})
process.exitCode = status ?? 1
