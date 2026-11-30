import { ConfigBody } from '../../../config-body'

export const dynamic = 'force-dynamic'

// Dynamic: rendered for each request, on the server that register() configured.
export default function Page() {
  return <ConfigBody route="/above/dynamic" />
}
