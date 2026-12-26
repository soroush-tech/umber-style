'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { Button, Panel, Pulse } from './client'

const Lazy = dynamic(() => import('./Lazy'))
const LazyInBrowser = dynamic(() => import('./Lazy'), { ssr: false })

export function Interactive() {
  const [isChanged, setChanged] = useState(false)
  return (
    <Panel>
      <Button data-hover>Base</Button>
      <Button data-hover tone={isChanged ? 'gold' : 'pink'} onClick={() => setChanged(true)}>
        Change
      </Button>
      <Pulse>Pulse</Pulse>
      <Lazy />
      {isChanged ? <LazyInBrowser /> : null}
    </Panel>
  )
}
