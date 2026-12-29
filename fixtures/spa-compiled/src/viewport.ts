import { styled } from '@umber-style/react'

// Read when the module is imported: it cannot run in Node, so its component stays at run time.
const initialWidth = window.innerWidth

/** A static component of a module that needs a browser. */
export const Viewport = styled('p', { name: 'Viewport' })({
  fontStyle: 'italic',
  outline: initialWidth > 0 ? '1px dotted' : 'none',
})
