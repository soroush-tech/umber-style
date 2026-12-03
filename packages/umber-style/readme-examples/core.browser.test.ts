// readme start
import { createEngine } from '@umber-style/core'

const theme = { palette: { primary: '#1b5fd1', text: '#1a1a1a' }, space: [0, 4, 8, 16] }
const dark = { palette: { primary: '#8ab4ff', text: '#f2f2f2' } }

const engine = createEngine(theme, { prefix: 'umber' })
const { refs } = engine

const button = engine.css({
  color: refs.palette.primary,
  padding: refs.space[2],
  '&:hover': { opacity: 0.8 },
})
const light = engine.themeClass(theme, 'light')
const night = engine.themeClass(dark, 'dark')

// The theme is a class: put one on <html> and every var(--umber-...) below it has a value.
document.documentElement.className = light
document.body.className = button

const expected = {
  button: 'umber-sarboa',
  light: 'umber-theme-jg3s2a umber-boundary umber-scheme-light',
  night: 'umber-theme-l0twti umber-boundary umber-scheme-dark',
}
// readme end

it('makes one class for the style and one class for each theme', () => {
  expect({ button, light, night }).toEqual(expected)
  expect(document.body.className).toBe(button)
})
