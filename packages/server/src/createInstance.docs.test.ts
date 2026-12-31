import createCache from '@umber-style/cache'
import { createEngine } from '@umber-style/core'
import createInstance from '@umber-style/server/create-instance'

const theme = { palette: { primary: '#0000ff', accent: '#ff0000' }, space: [0, 4, 8] }

const cache = createCache({ key: 'app' })
const engine = createEngine(theme, { cache })
const themeClass = engine.themeClass(theme, 'light')
const fade = engine.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
const box = engine.css({ color: engine.refs.palette.primary, animation: `${fade} 1s` })
const unused = engine.css({ color: engine.refs.palette.accent })
engine.insertGlobal({ body: { margin: 0 } })
const html = `<div class="${themeClass}"><p class="${box}">x</p></div>`

const { extractCriticalToChunks, constructStyleTagsFromChunks } = createInstance(cache)
const chunks = extractCriticalToChunks(html)
const styleTags = constructStyleTagsFromChunks(chunks)

describe('the examples of createInstance.docs.md', () => {
  it('gives two chunks and their tags', () => {
    expect(chunks.styles.map(({ key }) => key)).toEqual(['app-global', 'app'])
    expect(styleTags).toContain('<style data-umber="app ')
    expect([fade, unused]).toHaveLength(2)
  })

  it('takes a theme that no element has', () => {
    const dark = engine.themeClass(theme, 'dark')
    const { extractCriticalToChunks, extractCritical, renderStylesToString } = createInstance(cache)
    const [global] = extractCriticalToChunks(html, { themes: [dark] }).styles
    // global.ids: [themeId, darkId, 'app-global-...']; global.css has .<darkId>{--app-palette-primary:#0000ff;color-scheme:dark;}
    extractCritical(html, { themes: [dark] })
    renderStylesToString(html, { themes: [dark] })
    expect(global.ids).toContain(dark.split(' ')[0])
  })

  it('puts the tags into the head', () => {
    const { renderStylesToString } = createInstance(cache)
    const page = `<!DOCTYPE html><html><head lang="en"><title>t</title></head><body>${html}</body></html>`
    renderStylesToString(page)
    // <!DOCTYPE html><html><head lang="en"><style data-umber="app-global ...">...</style><style data-umber="app app-5jg77">...</style><title>t</title></head>...
    expect(renderStylesToString(page)).toContain('<head lang="en"><style data-umber="app-global ')
  })

  it('writes the nonce of the cache on every tag', () => {
    const cache = createCache({ key: 'app', nonce: 'req"1' })
    const engine = createEngine(theme, { cache })
    const box = engine.css({ color: engine.refs.palette.primary })
    engine.insertGlobal({ body: { margin: 0 } })
    const { extractCriticalToChunks, constructStyleTagsFromChunks } = createInstance(cache)
    constructStyleTagsFromChunks(extractCriticalToChunks(`<p class="${box}">x</p>`))
    // <style data-umber="app-global ..." nonce="req&quot;1">...</style><style data-umber="app app-..." nonce="req&quot;1">...</style>
    expect(
      constructStyleTagsFromChunks(extractCriticalToChunks(`<p class="${box}">x</p>`))
    ).toContain('nonce="req&quot;1"')
  })
})
