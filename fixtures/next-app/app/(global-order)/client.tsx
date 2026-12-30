'use client'

import { Global } from '@umber-fixtures/shared/style'
import { useState } from 'react'

// The `Global` components of a client component: one that the layout keeps on every page, and one that
// a button mounts and unmounts.
export function ClientBodyColor() {
  return <Global styles={{ body: { color: 'rgb(0, 0, 200)', textIndent: '9px' } }} />
}

export function ClientWordSpacing() {
  const [isOn, setIsOn] = useState(false)
  return (
    <>
      <button type="button" data-testid="global-order-toggle" onClick={() => setIsOn(!isOn)}>
        Word spacing
      </button>
      {isOn && <Global styles={{ body: { wordSpacing: '7px' } }} />}
    </>
  )
}
