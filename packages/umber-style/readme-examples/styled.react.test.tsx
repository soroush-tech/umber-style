// readme start
import styled from '@umber-style/styled'
import { renderToString } from 'react-dom/server'

const Button = styled('button', { name: 'Button' })({
  padding: 8,
  '&:hover': { opacity: 0.8 },
})

const html = renderToString(<Button>Save</Button>)
// readme end

it('renders the button with the class of its style', () => {
  expect(html).toMatch(/<button class="[^"]*button-root-[^"]+">Save<\/button>/)
})
