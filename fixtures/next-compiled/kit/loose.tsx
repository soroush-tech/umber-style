import './setup'
import { styled } from '@umber-style/react'
import type { ReactNode } from 'react'

// Not exported, so it is not compiled, and it has the class of `Row` in `server.tsx`, which is.
const Row = styled('div')({ display: 'flex', columnGap: 7 })

export function Loose({ children }: { children: ReactNode }) {
  return <Row>{children}</Row>
}
