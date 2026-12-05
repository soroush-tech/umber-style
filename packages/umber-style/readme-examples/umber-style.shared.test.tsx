// readme start
import { createStyle } from 'umber-style/react-hybrid'
import { renderToString } from 'react-dom/server'

// The elements come from a module that each platform resolves on its own: tags on the web, and on
// React Native the host components (`host.native.ts`: `export { View as Box, Text as Label } from 'react-native'`).
const Box = 'div'
const Label = 'span'

const theme = {
  palette: { surface: '#ffffff', text: '#1a1a1a' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider, StyleSheet, useStyle } = createStyle(theme, { prefix: 'umber' })

const Card = styled(Box, { name: 'Card' })(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  padding: theme.space[2],
  borderRadius: 8,
  web: { '&:hover': { opacity: 0.9 } },
  native: { elevation: 2 },
}))

const Text = styled(Label, { name: 'Text' })({ color: 'inherit' })

const sheet = StyleSheet.create({ title: { fontSize: 18, fontWeight: 'bold' } })

function Title({ children }: { children: string }) {
  const styles = useStyle(sheet)
  return <Text style={styles.title}>{children}</Text>
}

const html = renderToString(
  <ThemeProvider theme={theme}>
    <Card>
      <Title>Hello</Title>
    </Card>
  </ThemeProvider>
)
// readme end

it('renders the shared source on the web, where the web part applies', () => {
  expect(html).toMatch(
    /^<div class="umber-card-root-[^"]+"><span class="[^"]+">Hello<\/span><\/div>$/
  )
})
