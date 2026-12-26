import './setup'
import { styled } from '@umber-style/react'
import styles from './outside.module.css'

// The step before the build cannot run a module that imports a CSS module, so this one stays at run time.
export const edge = styles.edge
export const Outside = styled('p', { name: 'Outside' })<{ gap?: number }>(
  { color: 'teal', margin: 1 },
  ({ gap }) => (gap ? { margin: gap } : undefined)
)
