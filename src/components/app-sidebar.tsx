import { CalendarClockIcon, CheckIcon, FlameIcon, LayoutGridIcon, PlusIcon, UserRoundIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Backup } from '@/components/backup'
import { NewPersona } from '@/components/new-persona'
import { Portrait } from '@/components/portrait'
import { useSync } from '@/components/sync-provider'
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from '@/components/ui/sidebar'
import { WarmupRing } from '@/components/warmup-ring'
import type { NavPersona, Navigation } from '@/server/navigation'
import { cn } from '@/lib/utils'

const summarize = ({ paused, warmup }: NavPersona): string =>
  paused ? 'Pausada' : (warmup?.summary ?? 'Sem conta ligada')

interface PersonaItemProps {
  persona: NavPersona
}

const PersonaItem = ({ persona }: PersonaItemProps): ReactNode => {
  const { id, name, portrait, paused, accountIds, warmup } = persona
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const period = params.get('dias')
  const { setOpenMobile } = useSidebar()
  const { syncing } = useSync()

  const active = pathname === `/personas/${id}` || accountIds.some((accountId) => pathname === `/aquecimento/${accountId}`)
  // Trocar de persona mantém o assunto da tela: quem está vendo aquecimento continua em aquecimento.
  const [account] = accountIds
  const href = pathname.startsWith('/aquecimento') && account !== undefined
    ? `/aquecimento/${account}`
    : `/personas/${id}${period ? `?dias=${period}` : ''}`
  const summary = accountIds.some((accountId) => syncing.has(accountId)) ? 'Lendo o TikTok…' : summarize(persona)

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        size="lg"
        isActive={active}
        tooltip={`${name}: ${summary}`}
        render={<Link to={href} aria-current={active ? 'page' : undefined} onClick={() => setOpenMobile(false)} />}
      >
        <WarmupRing warmup={paused ? null : warmup} className={cn('group-data-[collapsible=icon]:size-8', paused && 'opacity-60 grayscale')}>
          <Portrait personaId={id} name={name} file={portrait} />
        </WarmupRing>
        <span className="grid min-w-0 flex-1 leading-tight">
          <span title={name} className="truncate font-medium">{name}</span>
          <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
            <span className="truncate">{summary}</span>
            {warmup?.doneToday && !paused && (
              <span title="Já aqueceu hoje"><CheckIcon aria-hidden className="size-3.5! text-warm" /><span className="sr-only">Já aqueceu hoje</span></span>
            )}
          </span>
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

const describePending = (count: number): string | null => {
  if (count === 0) return null
  return count === 1 ? 'falta 1' : `faltam ${count}`
}

interface AppSidebarProps {
  navigation: Navigation
}

export const AppSidebar = ({ navigation: { personas, pendingToday } }: AppSidebarProps): ReactNode => {
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const pages = [
    { href: '/', label: 'Visão geral', Icon: LayoutGridIcon, badge: null },
    { href: '/aquecimento', label: 'Aquecimento', Icon: FlameIcon, badge: describePending(pendingToday) },
    { href: '/postagens', label: 'Postagens', Icon: CalendarClockIcon, badge: null },
  ]
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/" onClick={() => setOpenMobile(false)} />}>
              <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><UserRoundIcon /></span>
              <span className="font-semibold">Social Farm</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {pages.map(({ href, label, Icon, badge }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    isActive={pathname === href}
                    tooltip={badge ? `${label}: ${badge} hoje` : label}
                    render={<Link to={href} aria-current={pathname === href ? 'page' : undefined} onClick={() => setOpenMobile(false)} />}
                  >
                    <Icon /><span>{label}</span>
                  </SidebarMenuButton>
                  {badge && <SidebarMenuBadge className="text-warm">{badge}<span className="sr-only"> hoje</span></SidebarMenuBadge>}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Personas</SidebarGroupLabel>
          <NewPersona trigger={<SidebarGroupAction aria-label="Nova persona" title="Nova persona"><PlusIcon /></SidebarGroupAction>} />
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {personas.map((persona) => <PersonaItem key={persona.id} persona={persona} />)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <Backup />
      <SidebarRail />
    </Sidebar>
  )
}
