import { ClientBadge, ClientProbe } from './client-parts'
import { ServerCard, ServerNote, ServerProbe } from './server-parts'

/** The page of every route: server components and client components, styled and reading the theme. */
export function ConfigBody({ route }: { route: string }) {
  return (
    <ServerCard data-testid="cfg-card" data-route={route}>
      <ServerNote data-testid="cfg-note">Server</ServerNote>
      <ServerProbe />
      <ClientBadge data-testid="cfg-badge">Client</ClientBadge>
      <ClientProbe />
    </ServerCard>
  )
}
