import { styled } from '@umber-style/react'
import { side } from './side'

/** Its base in a browser is not the one that the build finds in Node. */
export const Sided = styled('p', { name: 'Sided' })({
  textIndent: side === 'browser' ? 12 : 40,
})
