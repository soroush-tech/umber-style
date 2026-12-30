// readme start
import { Text, View } from 'react-native'
import { createStyle } from 'react-native-umber'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider } = createStyle(theme)

// On React Native a style function gets the real values: `padding` is the number 8.
const Card = styled(View)(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  padding: theme.space[2],
}))
const Label = styled(Text)(({ theme }) => ({ color: theme.palette.onPrimary }))

export const App = () => (
  <ThemeProvider theme={theme}>
    <Card>
      <Label>Hello</Label>
    </Card>
  </ThemeProvider>
)
// readme end

import { render } from '@testing-library/react'

it('gives the components the real values of the theme', () => {
  const { container } = render(<App />)
  expect(container.innerHTML).toContain('&quot;padding&quot;:8')
})
