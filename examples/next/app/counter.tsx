'use client'

import { useState } from 'react'
import { keyframes, styled } from './style'
import { Button, Row } from './ui'

const pop = keyframes({ from: { scale: 1.5, opacity: 0.4 } }, { label: 'pop' })

const Count = styled('output')(({ theme }) => ({
  display: 'inline-block',
  minWidth: 48,
  textAlign: 'center',
  fontSize: theme.fontSizes.xl,
  fontWeight: 700,
  color: theme.palette.primary,
  animation: `${pop} 250ms ease-out`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
}))

export function Counter() {
  const [count, setCount] = useState(0)
  return (
    <Row>
      <Button onClick={() => setCount(count - 1)}>less</Button>
      {/* A new element for each number, so the animation runs again. */}
      <Count key={count}>{count}</Count>
      <Button onClick={() => setCount(count + 1)}>more</Button>
    </Row>
  )
}
