// A library that leaves two types to inference: the cache that `createCache` makes and the result of a
// `css` template. It depends on the React binding alone, so `@umber-style/core` cannot be resolved from
// here, and the declarations the emit writes must name the binding.
import { createCache, css } from '@umber-style/react'

export const cache = createCache({ key: 'lib' })

export const rule = css`
  color: red;
`
