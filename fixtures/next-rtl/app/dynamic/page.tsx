import { RtlBody } from '../body'

// Rendered for each request.
export const dynamic = 'force-dynamic'

export default function Page() {
  return <RtlBody route="/dynamic" />
}
