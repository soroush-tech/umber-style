import { keyframes, styled } from '@umber-style/react'

/** The animation of the enter pages: an element that has not played it is invisible. */
export const appear = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'appear' })

/** Puts what follows it below the view. */
export const Below = styled('div', { name: 'Below' })({ height: 3000 })
