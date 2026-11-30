import { ClientBadge, ClientProbe } from '../client-parts'
import { ServerCard, ServerNote, ServerProbe } from '../server-parts'

// Static: the build prerenders it, which is where a binding at definition used to fail.
export default function ConfigPage() {
  return (
    <ServerCard data-testid="cfg-card">
      <ServerNote data-testid="cfg-note">Server</ServerNote>
      <ServerProbe />
      <ClientBadge data-testid="cfg-badge">Client</ClientBadge>
      <ClientProbe />
    </ServerCard>
  )
}
