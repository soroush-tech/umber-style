'use client'

import './setup'
import { styled } from '@umber-style/react'

export const LazyBox = styled('div', { name: 'LazyBox' })<{ gap?: number }>(
  { padding: 5, color: 'maroon' },
  ({ gap }) => (gap ? { padding: gap } : undefined)
)

export default function Lazy() {
  return <LazyBox gap={19}>Lazy text</LazyBox>
}
