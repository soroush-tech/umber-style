// readme start
import { createStyle } from '@umber-style/react-hybrid'
import { renderToString } from 'react-dom/server'

// The elements come from a module that each platform resolves on its own: tags on the web, and on
// React Native the host components (`host.native.ts`).
const Box = 'div'

const theme = { palette: { surface: '#ffffff' }, space: [0, 4, 8, 16] }

const { styled, ThemeProvider } = createStyle(theme, { prefix: 'umber' })

const Card = styled(Box, { name: 'Card' })(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  padding: theme.space[2],
  web: { '&:hover': { opacity: 0.9 } },
  native: { elevation: 2 },
}))

const html = renderToString(
  <ThemeProvider theme={theme}>
    <Card>Hello</Card>
  </ThemeProvider>
)
// readme end

it('renders the card with the class of its style', () => {
  expect(html).toContain('umber-card-root-')
})
