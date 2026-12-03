// readme start
import { createApp, h } from 'vue'
import { createStyle } from '@umber-style/vue'

const theme = {
  palette: { primary: '#1b5fd1', onPrimary: '#ffffff' },
  space: [0, 4, 8, 16],
}

const { styled, ThemeProvider } = createStyle(theme, { prefix: 'umber' })

const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  padding: theme.space[2],
  '&:hover': { opacity: 0.8 },
}))

const root = document.createElement('div')

createApp({
  render: () => h(ThemeProvider, { theme }, () => h(Button, null, () => 'Save')),
}).mount(root)

const expected = '<button class="umber-button-root-15gvy7r">Save</button>'
// readme end

it('renders the button with one class', () => {
  expect(root.innerHTML).toBe(expected)
})
