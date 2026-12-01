import { styled } from '@umber-style/react'

// Styled server components: the frame they sit in, and a box placed from the start of the line.
export const Frame = styled('div', { name: 'Frame' })({
  position: 'relative',
  width: 300,
  height: 40,
})

export const ServerBox = styled('div', { name: 'ServerBox' })({
  position: 'absolute',
  left: 10,
  top: 5,
  width: 50,
  height: 20,
  marginLeft: 7,
  borderLeftWidth: 3,
  borderLeftStyle: 'solid',
})
