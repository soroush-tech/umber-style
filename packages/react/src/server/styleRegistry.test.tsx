import { renderToStaticMarkup } from 'react-dom/server'
import {
  createRegistryStore,
  getRegistryContext,
  markRegistryRendered,
  registerTexts,
  useStyleRegistry,
} from './styleRegistry'

const a = { href: 'rg-a', text: '.rg-a{color:red;}' }
const b = { href: 'rg-b', text: '.rg-b{color:blue;}' }

/** `run`, where there is no document, as a server render is. */
function onServer<R>(run: () => R): R {
  vi.stubGlobal('document', undefined)
  try {
    return run()
  } finally {
    vi.unstubAllGlobals()
  }
}

describe('registerTexts', () => {
  it('holds nothing in the browser, where nothing would write it', () => {
    const store = createRegistryStore()
    registerTexts(store, 'rg', [a], 'n1')
    expect(store).toEqual({ seen: new Set(), pending: [] })
  })

  it('holds each text of the request once, with its prefix, and keeps the first nonce as the request nonce', () => {
    const store = createRegistryStore()
    onServer(() => {
      registerTexts(store, 'rg', [a], undefined)
      registerTexts(store, 'rg', [a, b], 'n1')
      registerTexts(store, 'other', [a], 'n2')
    })
    expect(store.nonce).toBe('n1')
    expect(store.pending).toEqual([
      { prefix: 'rg', ...a },
      { prefix: 'rg', ...b, nonce: 'n1' },
      { prefix: 'other', ...a, nonce: 'n2' },
    ])
  })
})

describe('useStyleRegistry', () => {
  it('reads the context once a registry has rendered', () => {
    const Probe = () => <>{String(useStyleRegistry()?.pending.length)}</>
    const store = createRegistryStore()
    const { Provider } = getRegistryContext()
    expect(
      renderToStaticMarkup(
        <Provider value={store}>
          <Probe />
        </Provider>
      )
    ).toBe('undefined')
    markRegistryRendered()
    expect(
      renderToStaticMarkup(
        <Provider value={store}>
          <Probe />
        </Provider>
      )
    ).toBe('0')
    expect(renderToStaticMarkup(<Probe />)).toBe('undefined')
  })
})
