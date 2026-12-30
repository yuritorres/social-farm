import { FlameIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLoaderData } from 'react-router'
import { Page } from '@/components/page'
import { PhoneQueueProvider } from '@/components/phone-queue'
import { StartPhoneSession } from '@/components/phone-session'
import { PhoneStatus } from '@/components/phone-status'
import { StatCard, StatGroup } from '@/components/stat'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { EditWarmupRule } from '@/components/warmup-rule'
import { WarmupRow } from '@/components/warmup-row'
import { formatCount, formatMinutes } from '@/lib/format'
import { totalWarmup } from '@/lib/warmup'
import type { WarmupScreen } from '@/server/screens'

const TITLE = 'Aquecimento'

export const WarmupPage = (): ReactNode => {
  const { rule, warmups, pendingToday, phoneAccounts, phoneSupported } = useLoaderData<WarmupScreen>()
  if (warmups.length === 0) {
    return (
      <Page title={TITLE} actions={<EditWarmupRule rule={rule} />}>
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon"><FlameIcon /></EmptyMedia>
            <EmptyTitle>Ligue uma conta do TikTok ou do Instagram a uma persona para acompanhar o aquecimento.</EmptyTitle>
          </EmptyHeader>
          <EmptyContent><Button nativeButton={false} render={<Link to="/" />}>Ver personas</Button></EmptyContent>
        </Empty>
      </Page>
    )
  }

  const active = warmups.filter(({ persona }) => persona.status === 'active')
  const warm = active.filter(({ assessment }) => assessment.state === 'warm').length
  const sessions = active.flatMap((warmup) => warmup.sessions)
  return (
    <PhoneQueueProvider>
      <Page title={TITLE} actions={<><EditWarmupRule rule={rule} />{phoneSupported && <StartPhoneSession accounts={phoneAccounts} />}</>}>
        <StatGroup>
          <StatCard label="Falta aquecer hoje" value={formatCount(pendingToday)} />
          <StatCard label={active.length === 1 ? 'Conta aquecida' : 'Contas aquecidas'} value={`${warm} de ${active.length}`} />
          <StatCard label="Aquecimentos feitos" value={formatCount(sessions.length)} />
          <StatCard label="Tempo somado" value={formatMinutes(totalWarmup(sessions).minutes)} />
        </StatGroup>
        {phoneSupported && <PhoneStatus warmups={warmups} />}
        <section aria-label="Contas">
          <Card className="py-0">
            <ul className="divide-y">{warmups.map((warmup) => <WarmupRow key={warmup.account.id} warmup={warmup} rule={rule} />)}</ul>
          </Card>
        </section>
      </Page>
    </PhoneQueueProvider>
  )
}
