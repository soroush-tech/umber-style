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

// readme:props start
// A function style reads the props; a prop the element does not take is not forwarded to it.
const Badge = styled('span', { name: 'Badge' })<{ tone?: 'primary' | 'plain' }>(({ tone }) => ({
  padding: 4,
  color: tone === 'primary' ? 'white' : 'inherit',
  backgroundColor: tone === 'primary' ? 'royalblue' : 'transparent',
}))

const badgeHtml = renderToString(<Badge tone="primary">new</Badge>)
// readme:props end

// readme:as start
// `as` renders another element with the same class.
const linkHtml = renderToString(<Button as="a">Save</Button>)
// readme:as end

// readme:wrap start
// Wrapping makes one component: the styles of Button first, then these, in one class.
const WideButton = styled(Button, { name: 'WideButton' })({ width: '100%' })

const wideHtml = renderToString(<WideButton>Save</WideButton>)
// readme:wrap end

// readme:style start
import { StyleSheet } from '@umber-style/react'

// The style prop takes entries of a sheet, and no style attribute is rendered.
const overrides = StyleSheet.create({ danger: { backgroundColor: 'firebrick', borderRadius: 0 } })

const dangerHtml = renderToString(<Button style={overrides.danger}>Delete</Button>)
// readme:style end

it('forwards the props the element takes and keeps the others off it', () => {
  expect(badgeHtml).toMatch(/^<span class="[^"]*badge-root-[^"]+">new<\/span>$/)
})

it('renders another element with the same class for as', () => {
  expect(linkHtml).toMatch(/^<a class="[^"]*button-root-[^"]+">Save<\/a>$/)
})

it('wraps a styled component into one element and one class', () => {
  expect(wideHtml).toMatch(/^<button class="[^"]*wide-button-root-[^"]+">Save<\/button>$/)
})

it('puts the entry of the sheet in a class, with no style attribute', () => {
  expect(dangerHtml).toMatch(/^<button class="[^"]+">Delete<\/button>$/)
  expect(dangerHtml).not.toContain('style=')
})
