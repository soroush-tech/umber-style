// readme start
import { Pressable, Text, View } from 'react-native'
import { createStyle, multiply } from '@umber-style/react-native'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider, StyleSheet, useStyle } = createStyle(theme)

// On React Native a style function gets the real values: `padding` is the number 16.
const Button = styled(Pressable)(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  padding: multiply(theme.space[2], 2),
  borderRadius: 8,
}))
const Label = styled(Text)(({ theme }) => ({ color: theme.palette.onPrimary }))

const sheet = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', gap: theme.space[2] },
}))

function Row() {
  const styles = useStyle(sheet)
  return (
    <View style={styles.row}>
      <Button>
        <Label>Save</Label>
      </Button>
    </View>
  )
}

export const App = () => (
  <ThemeProvider theme={theme}>
    <Row />
  </ThemeProvider>
)
// readme end

import { render } from '@testing-library/react'

it('gives the components the real values of the theme', () => {
  const { container } = render(<App />)
  expect(container.innerHTML).toContain(
    '&quot;flexDirection&quot;:&quot;row&quot;,&quot;gap&quot;:8'
  )
})
