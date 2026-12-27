'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { Button, Panel, Pulse, VariantButton, WidthBox } from './client'

const Lazy = dynamic(() => import('./Lazy'))
const LazyInBrowser = dynamic(() => import('./Lazy'), { ssr: false })

export function Interactive() {
  const [isChanged, setChanged] = useState(false)
  const [isUmber, setIsUmber] = useState(false)
  const [width, setWidth] = useState('200')
  return (
    <Panel>
      <Button data-hover>Base</Button>
      <Button data-hover tone={isChanged ? 'gold' : 'pink'} onClick={() => setChanged(true)}>
        Change
      </Button>
      <Pulse>Pulse</Pulse>
      <VariantButton variant={isUmber} onClick={() => setIsUmber(!isUmber)}>
        Variant
      </VariantButton>
      <label>
        Width{' '}
        <input
          type="number"
          min="0"
          value={width}
          onChange={(event) => setWidth(event.target.value)}
        />
      </label>
      <WidthBox width={Number(width)}>Box</WidthBox>
      <Lazy />
      {isChanged ? <LazyInBrowser /> : null}
    </Panel>
  )
}
