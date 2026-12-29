import './setup'
import { styled } from '@umber-style/react'
import styles from './framed.module.css'

export const edge = styles.edge
export const Framed = styled('p', { name: 'Framed' })({ color: 'navy', padding: 3 })
// Its style holds a class name that Turbopack makes, and the step before the build makes another one.
export const Inside = styled('b', { name: 'Inside' })({
  letterSpacing: 1,
  [`.${styles.edge} &`]: { color: 'purple' },
})
