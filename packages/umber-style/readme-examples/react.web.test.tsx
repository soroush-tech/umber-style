document.body.innerHTML = '<div id="root"></div>'
// readme start
import { createRoot } from 'react-dom/client'
import { createStyle } from '@umber-style/react'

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

const App = () => (
  <ThemeProvider theme={theme}>
    <Button>Save</Button>
  </ThemeProvider>
)

createRoot(document.getElementById('root') as HTMLElement).render(<App />)

// The page ends up as: the provider renders no element, its variables are declared on :root.
const expected = '<button class="umber-button-root-15gvy7r">Save</button>'
// readme end

it('renders the button with one class', async () => {
  await vi.waitFor(() => expect(document.getElementById('root')?.innerHTML).toBe(expected))
})
