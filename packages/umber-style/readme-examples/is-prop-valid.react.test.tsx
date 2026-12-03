// readme start
import isPropValid from '@umber-style/is-prop-valid/react'
import { createStyle } from '@umber-style/react'
import type { ComponentProps } from 'react'
import { renderToString } from 'react-dom/server'

const theme = { palette: { primary: '#1b5fd1', text: '#1a1a1a' } }
const { styled } = createStyle(theme, { prefix: 'umber', hasServerStyleElements: false })

function Anchor(props: ComponentProps<'a'>) {
  return <a {...props} />
}

// `tone` styles the link and stays off the element: Anchor gets `href` and the class only.
const Link = styled(Anchor, { shouldForwardProp: isPropValid })<{ tone?: 'primary' }>(
  ({ theme, tone }) => ({ color: tone === 'primary' ? theme.palette.primary : 'inherit' })
)

const html = renderToString(
  <Link tone="primary" href="/docs">
    Docs
  </Link>
)
// readme end

it('keeps the prop that only the style reads off the element', () => {
  expect(isPropValid('href')).toBe(true)
  expect(isPropValid('tone')).toBe(false)
  expect(html).toMatch(/^<a href="\/docs" class="umber-[^"]+">Docs<\/a>$/)
})
