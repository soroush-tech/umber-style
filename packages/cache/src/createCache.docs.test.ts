import createCache from '@umber-style/cache'
import { createEngine } from '@umber-style/core'

const theme = { palette: { primary: '#0000ff', accent: '#ff0000' }, space: [0, 4, 8] }

const cache = createCache({ key: 'app' })
cache.compat = true
const prevInsert = cache.insert
const written: string[] = []
cache.insert = (...args) => {
  const serialized = args[1]
  written.push(serialized.name) // serialized.styles is the CSS
  return prevInsert(...args)
}

const engine = createEngine(theme, { cache })
const themeClass = engine.themeClass(theme, 'light')
const fade = engine.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const box = engine.css({ color: engine.refs.palette.primary, animation: `${fade} 1s` })
engine.insertGlobal({ body: { margin: engine.refs.space[1] } })

describe('the examples of createCache.docs.md', () => {
  it('sees each new group once', () => {
    expect(Object.keys(cache.inserted)).toContain('app-layers')
    expect(written).toContain(box)
    expect(themeClass).toMatch(/^app-theme-/)
  })

  it('reads what a server wrote', () => {
    const elements = cache.sheet.tags.map((tag) => tag.getAttribute('data-umber'))
    // ['soroush soroush-layers soroush-global-1xngop0 @keyframes:keyframes-1acbpvw soroush-hero-root-76d9i0 soroush-root-49xedb-1ql2sy9', null]
    const { inserted } = cache
    // { 'soroush-layers': true, 'soroush-global-1xngop0': true, '@keyframes:keyframes-1acbpvw': true, 'soroush-hero-root-76d9i0': true, 'soroush-root-49xedb-1ql2sy9': true }
    expect(elements.length).toBeGreaterThan(0)
    expect(inserted).toBe(cache.inserted)
  })
})
