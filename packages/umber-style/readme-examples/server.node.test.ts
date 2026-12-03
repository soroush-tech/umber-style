// @vitest-environment node
// readme start
import createCache from '@umber-style/cache'
import { createEngine } from '@umber-style/core'
import createInstance from '@umber-style/server/create-instance'

const theme = { palette: { primary: '#0000ff', accent: '#ff0000' }, space: [0, 4, 8] }

const cache = createCache({ key: 'app' })
const engine = createEngine(theme, { cache })
const box = engine.css({ color: engine.refs.palette.primary })
engine.css({ color: engine.refs.palette.accent })

const html = `<div class="${engine.themeClass(theme, 'light')}"><p class="${box}">x</p></div>`

// The CSS of this page in two chunks: the theme and global rules, then the rules of its classes.
const { extractCriticalToChunks, constructStyleTagsFromChunks } = createInstance(cache)
const chunks = extractCriticalToChunks(html)
const styleTags = constructStyleTagsFromChunks(chunks)

const expectedKeys = ['app-global', 'app']
// readme end

it('gives one chunk for the theme and one for the classes, as style tags', () => {
  expect(chunks.styles.map((chunk) => chunk.key)).toEqual(expectedKeys)
  expect(styleTags).toContain('<style data-umber="app app-')
  expect(styleTags).not.toContain('accent')
})
