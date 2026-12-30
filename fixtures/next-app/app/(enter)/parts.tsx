import { keyframes, styled } from '@umber-fixtures/shared/style'
import { animation, on } from '@umber-style/motion'

// No `'use client'` here or in a file that imports this one: no code of the app calls `on()` in the
// browser, so the observer of `on('enter')` starts from what the server build renders (#394).
const appear = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })

export const Below = styled('div')({ height: '200vh' })

export const Entering = styled('p')(
  on('enter', animation({ keyframes: appear, duration: 100, fill: 'both' }))
)
