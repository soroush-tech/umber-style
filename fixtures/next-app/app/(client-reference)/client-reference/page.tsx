import '../setup'
import { styled } from '@umber-style/react'
import { Button } from '../button'

// Each request renders it, so that the server render of the client build runs at request time.
export const dynamic = 'force-dynamic'

// `styled()` over a client component in a server file (#376).
const Wide = styled(Button)({ fontSize: 13 })

export default function ClientReferencePage() {
  return <Wide data-testid="wide">Save</Wide>
}
