import { styled } from '@umber-style/vue'

/**
 * A component that only the browser renders, in a chunk of its own: the CSS file of its base arrives after
 * the style element of the page, and the padding of the prop has to win over it.
 */
export const More = styled('div', { name: 'More' })(
  ({ theme }) => ({ color: theme.palette.primary, padding: theme.space[1] }),
  ({ wide }) => (wide ? { padding: '24px' } : {})
)
