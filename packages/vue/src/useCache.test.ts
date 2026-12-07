import { createApp, defineComponent, h } from 'vue'
import { createCache, createMemorySheet, type Cache } from '@umber-style/core'
import { CacheProvider } from './CacheProvider'
import { createStyle } from './createStyle'
import { createDefaultStyle } from './defaultStyle'

afterEach(() => {
  document.body.innerHTML = ''
})

/** A cache over a sheet in memory. */
function makeCache(prefix: string): Cache {
  return createCache({ prefix, sheet: createMemorySheet(), hasDevChecks: false })
}

/** Mounts `component` in a new element of the page. */
function mount(component: Parameters<typeof createApp>[0]) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const app = createApp(component)
  app.mount(container)
  return app
}

describe('useCache', () => {
  it('gives the cache of the engine of the style where no provider is above', () => {
    const style = createStyle({}, { prefix: 'uca' })
    let seen: Cache | undefined
    mount(
      defineComponent({
        setup() {
          seen = style.useCache()
          return () => null
        },
      })
    )
    expect(seen).toBe(style.engine.cache)
  })

  it('gives the cache of the nearest CacheProvider', () => {
    const style = createStyle({}, { prefix: 'ucb' })
    const provided = makeCache('ucp')
    const inner = makeCache('ucq')
    const seen: Record<string, Cache> = {}
    const Probe = defineComponent({
      props: { name: { type: String, required: true } },
      setup(props) {
        seen[props.name] = style.useCache()
        return () => null
      },
    })
    mount(
      defineComponent({
        setup: () => () => [
          h(CacheProvider, { value: provided }, () => [
            h(Probe, { name: 'provided' }),
            h(CacheProvider, { value: inner }, () => h(Probe, { name: 'inner' })),
          ]),
          h(Probe, { name: 'outside' }),
        ],
      })
    )
    expect(seen.provided).toBe(provided)
    expect(seen.inner).toBe(inner)
    expect(seen.outside).toBe(style.engine.cache)
  })

  it('is forwarded by the default style to its engine, once configured', () => {
    const base = makeCache('ucd')
    const style = createDefaultStyle()
    style.configure({ cache: base })
    let seen: Cache | undefined
    mount(
      defineComponent({
        setup() {
          seen = style.useCache()
          return () => null
        },
      })
    )
    expect(seen).toBe(base)
  })
})
