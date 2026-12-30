// readme start
import { createEngine } from '@umber-style/core'

const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8, 16] }

const engine = createEngine(theme, { prefix: 'umber' })
const button = engine.css({ color: engine.refs.palette.primary, padding: engine.refs.space[2] })
const light = engine.themeClass(theme, 'light')

document.documentElement.className = light
document.body.className = button
// readme end

it('makes a class and a theme class', () => {
  expect(button).toMatch(/^umber-/)
  expect(light).toContain('umber-scheme-light')
})
