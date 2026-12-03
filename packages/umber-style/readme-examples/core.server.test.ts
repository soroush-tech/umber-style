// @vitest-environment node
// readme start
import { createEngine, extractPageStyles } from '@umber-style/core'

const theme = { palette: { primary: '#1b5fd1', accent: '#c2410c' } }

const engine = createEngine(theme, { prefix: 'umber' })
const used = engine.css({ color: engine.refs.palette.primary })
engine.css({ color: engine.refs.palette.accent })

// The CSS one page needs: the rules of the classes its HTML names, and the theme variables they read.
const html = `<p class="${engine.themeClass(theme, 'light')} ${used}">Hello</p>`
const { css, tag } = extractPageStyles(engine.cache, html)

const expected = `@layer umber-theme,umber-global,umber-components,umber-overrides;@layer umber-theme{.umber-theme-1gvjsj3{--umber-palette-primary:#1b5fd1;color-scheme:light;}}@layer umber-components{.umber-n8ncc0{color:var(--umber-palette-primary);}}`
// readme end

it('extracts the CSS of the classes the page uses, and none of the others', () => {
  expect(css).toBe(expected)
  expect(tag.startsWith('<style data-style="umber"')).toBe(true)
  expect(css).not.toContain('accent')
})
