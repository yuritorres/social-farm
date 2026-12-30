import { DownloadIcon, UploadIcon } from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { type BackupResult, native } from '@/android/native'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { SidebarFooter, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { success } from '@/lib/result'
import { cn } from '@/lib/utils'

/** Os dados só existem neste celular: sem a cópia, desinstalar o aplicativo apaga tudo. */
export const Backup = (): ReactNode => {
  const [result, setResult] = useState<BackupResult | null>(null)
  useEffect(() => {
    window.onBackupResult = setResult
    return () => {
      delete window.onBackupResult
    }
  }, [])

  return (
    <SidebarFooter>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton onClick={() => native().exportBackup()}><DownloadIcon /><span>Salvar cópia de segurança</span></SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <ConfirmDialog
            trigger={<SidebarMenuButton><UploadIcon /><span>Restaurar cópia</span></SidebarMenuButton>}
            title="Restaurar uma cópia?"
            message="As personas, fotos e aquecimentos deste celular são trocados pelos da cópia que você escolher."
            confirmLabel="Escolher cópia"
            action={async () => {
              native().restoreBackup()
              return success(null)
            }}
          />
        </SidebarMenuItem>
      </SidebarMenu>
      <p role="status" className={cn('px-2 text-xs text-muted-foreground', result?.ok === false && 'text-destructive')}>{result?.message}</p>
    </SidebarFooter>
  )
}
