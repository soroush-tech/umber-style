document.body.innerHTML = '<div id="root"></div>'
// readme start
import { createRoot } from 'react-dom/client'
import { createStyle } from 'react-umber'
import { transition } from 'react-umber/motion'

const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8, 16] }

const { styled, ThemeProvider } = createStyle(theme, { prefix: 'umber' })

const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  padding: theme.space[2],
  ...transition({ property: 'opacity', duration: 200 }),
}))

createRoot(document.getElementById('root') as HTMLElement).render(
  <ThemeProvider theme={theme}>
    <Button>Save</Button>
  </ThemeProvider>
)
// readme end

it('renders the button with the class of its style', async () => {
  await vi.waitFor(() =>
    expect(document.getElementById('root')?.innerHTML).toMatch(
      /^<button class="umber-button-root-[^"]+">Save<\/button>$/
    )
  )
})
