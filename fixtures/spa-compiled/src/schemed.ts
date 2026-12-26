import { styled, when, whenScheme } from '@umber-style/react'

/** Its base has a rule for the dark color scheme: which themes are dark is known where the provider renders. */
export const Schemed = styled('p', { name: 'Schemed' })({
  textIndent: 4,
  [whenScheme('dark')]: { textIndent: 20 },
})

/** Its base has a rule for the theme named `light`, the default: what shows with no name on the page. */
export const Named = styled('p', { name: 'Named' })({
  textIndent: 4,
  [when('light')]: { textIndent: 30 },
})
