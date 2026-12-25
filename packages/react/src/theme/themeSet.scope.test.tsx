import { act, useContext, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { at, createEngine } from '@umber-style/core'
import { bindEngine as bindServer } from '../style/createStyle.server'
import { bindEngine as bindClient } from '../style/createStyle'
import { keepRootRule, readPrefixStyle } from './ProviderScope'
import type { CacheFunction } from '../server/serverContext'

// The server build of the provider, rendered by the client build of React as a server of server
// components renders it: `ProviderScope`, the browser part, is real here.

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff' } }
const brand = { palette: { primary: '#ff0000' } }
const brandDark = { palette: { primary: '#ff8888' } }

const requestCache: CacheFunction = (make) => {
  let value: ReturnType<typeof make> | undefined
  return () => (value ??= make())
}

let roots: Root[] = []
let count = 0
let p = 'sc'
beforeEach(() => {
  count += 1
  p = `sc${count}`
})

afterEach(() => {
  for (const root of roots) act(() => root.unmount())
  roots = []
  for (const element of document.head.querySelectorAll('style')) element.remove()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function setup() {
  // The base theme has more than the themes of the set give, so that its root rule declares it under them.
  const engine = createEngine(
    { palette: { primary: '#0000ff', text: '#111111', extra: '#222222' } },
    { prefix: p }
  )
  return { engine, request: () => bindServer(engine, requestCache), client: bindClient(engine) }
}

function mount(node: ReactNode): HTMLElement {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
  return container
}

const styleElements = () => [
  ...document.head.querySelectorAll<HTMLStyleElement>(`style[data-precedence="${p}"]`),
]
const texts = () => styleElements().map((element) => element.textContent as string)

describe('the browser part of a provider with themes', () => {
  it('renders one style element for the whole set of the outermost provider, and no element', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const container = mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="system">
        <i />
      </ThemeProvider>
    )
    expect(container.innerHTML).toBe('<i></i>')
    const [root] = texts()
    expect(root).toContain(`--${p}-palette-extra:#222222;`)
    expect(styleElements()).toHaveLength(1)
    expect(root).toContain(
      `@layer ${p}-theme{:where(:root),:root[data-theme="light"],:host([data-theme="light"]){--${p}-palette-primary:#0000ff;`
    )
    expect(root).toContain(
      `:root[data-theme="dark"],:host([data-theme="dark"]){--${p}-palette-primary:#8888ff;`
    )
    expect(root).toContain('@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){')
    expect(styleElements()[0].dataset.href).toMatch(new RegExp(`^${p}-root-`))
  })

  it('tells the cache of its engine the set of the page, for the conditions compiled below it', () => {
    const { engine, request } = setup()
    const { ThemeProvider } = request()
    mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <i />
      </ThemeProvider>
    )
    engine.css({ ...at(engine.when('light'), { color: 'red' }) })
    expect(engine.cache.extract().css).toContain(
      `:where(:not([data-theme],[data-theme] *)){color:red;}`
    )
  })

  it('renders a nested provider that follows the page as a wrapper with no attribute', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const container = mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ light: brand, dark: brandDark }} defaultTheme="light">
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    const id = wrapper.className.split(' ')[0]
    const own = texts().find((text) => text.includes(`.${id}:not([data-theme])`)) as string
    expect(own).toContain(
      `@scope ([data-theme="dark"]) to ([data-theme]){.${id}:not([data-theme]){--${p}-palette-primary:#ff8888;}}`
    )
  })

  it('renders a nested provider with a switch: the attribute of its default, no script in the browser, and a rule for each name', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const container = mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ dark: brandDark }} defaultTheme="dark" switchKey="panel">
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
    expect(wrapper.querySelector('script')).toBeNull()
    const id = wrapper.className.split(' ')[0]
    const own = texts().find((text) => text.includes(`.${id}[data-theme="dark"]`)) as string
    expect(own).toContain(
      `.${id}[data-theme="dark"]{--${p}-palette-primary:#ff8888;color-scheme:dark;}`
    )
  })

  it('renders a follower with no defaultTheme with the default of the page, in the rules it makes', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const container = mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <ThemeProvider themes={{ light: brand, dark: brandDark }}>
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    const id = wrapper.className.split(' ')[0]
    const own = texts().find((text) => text.includes(`.${id}:not([data-theme])`)) as string
    expect(own).toContain(`.${id}:not([data-theme]){--${p}-palette-primary:#ff8888;}`)
    expect(own).toContain(`@scope ([data-theme="light"]) to ([data-theme])`)
  })

  it('writes the media block for a follower that takes system from the page', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const container = mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="system">
        <ThemeProvider themes={{ light: brand, dark: brandDark }}>
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    const id = (container.firstElementChild as HTMLElement).className.split(' ')[0]
    const own = texts().find((text) => text.includes(`.${id}:not([data-theme])`)) as string
    expect(own).toContain('@media (prefers-color-scheme: dark)')
  })

  it('names the class of a follower by the default it takes: the same props under another default are other rules', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const container = mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ light: brand, dark: brandDark }}>
          <b />
        </ThemeProvider>
        <ThemeProvider themes={{ light, dark }} defaultTheme="dark" switchKey="panel">
          <ThemeProvider themes={{ light: brand, dark: brandDark }}>
            <b />
          </ThemeProvider>
        </ThemeProvider>
      </ThemeProvider>
    )
    const [page, area] = [...container.querySelectorAll<HTMLElement>('div')].filter(
      (element) => element.className.includes(`${p}-theme-`) && !element.hasAttribute('data-theme')
    )
    const ids = [page, area].map((element) => element.className.split(' ')[0])
    expect(ids[0]).not.toBe(ids[1])
    const rule = (id: string) =>
      texts().find((text) => text.includes(`.${id}:not([data-theme])`)) as string
    expect(rule(ids[0])).toContain(`:not([data-theme]){--${p}-palette-primary:#ff0000;}`)
    expect(rule(ids[1])).toContain(`:not([data-theme]){--${p}-palette-primary:#ff8888;}`)
  })

  it('reads the theme of the default name, which the server did not know, for useTheme below', () => {
    const { request, client } = setup()
    const { ThemeProvider } = request()
    const seen: unknown[] = []
    const Probe = () => {
      seen.push(client.useTheme())
      return <i />
    }
    mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <ThemeProvider themes={{ light: brand, dark: brandDark }}>
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(seen.at(-1)).toMatchObject({ palette: { primary: '#ff8888' } })
  })

  it('gives the outermost provider with system and no defaultTheme the system, with its rules', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    mount(
      <ThemeProvider themes={{ light, dark }} system>
        <i />
      </ThemeProvider>
    )
    expect(texts()[0]).toContain(
      '@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){'
    )
  })

  it('gives a follower with its own default the `system` of the page above, in rules of its own', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const area = (
      <ThemeProvider themes={{ light: brand, dark: brandDark }} defaultTheme="light">
        <i />
      </ThemeProvider>
    )
    mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark" system>
        {area}
      </ThemeProvider>
    )
    expect(texts().join('')).toContain('@scope ([data-theme="system"]) to ([data-theme])')
  })

  it('throws for a follower with no defaultTheme where no provider with themes is above', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() =>
      mount(
        <ThemeProvider theme={light}>
          <ThemeProvider themes={{ light, dark }}>
            <i />
          </ThemeProvider>
        </ThemeProvider>
      )
    ).toThrow(/no provider with themes is above/)
  })

  it('throws for a switchKey on the outermost provider', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() =>
      mount(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light" switchKey="panel">
          <i />
        </ThemeProvider>
      )
    ).toThrow(/switchKey is for a nested provider/)
  })

  it('gives the set below it, with the whole theme of each name, and passes it on through one theme', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const { SetContext } = readPrefixStyle(p).contexts
    const sets: unknown[] = []
    const Probe = () => {
      sets.push(useContext(SetContext))
      return null
    }
    mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <Probe />
        <ThemeProvider theme={brand}>
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(sets[0]).toMatchObject({
      names: ['light', 'dark'],
      defaultTheme: 'dark',
      themes: { dark: { palette: { primary: '#8888ff', text: '#111111' } } },
    })
    expect(sets[1]).toBe(sets[0])
  })

  it('starts a name from the theme above where the set above lacks it, or there is none', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    const { SetContext } = readPrefixStyle(p).contexts
    const sets: { themes: Record<string, unknown> }[] = []
    const Probe = () => {
      sets.push(useContext(SetContext) as never)
      return null
    }
    mount(
      <>
        <ThemeProvider theme={light}>
          <ThemeProvider themes={{ light }} defaultTheme="light">
            <Probe />
          </ThemeProvider>
        </ThemeProvider>
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <ThemeProvider themes={{ light, extra: brand }} defaultTheme="light">
            <Probe />
          </ThemeProvider>
        </ThemeProvider>
      </>
    )
    expect(Object.keys(sets[0].themes)).toEqual(['light'])
    expect(sets[1].themes.extra).toMatchObject({ palette: { primary: '#ff0000', text: '#111111' } })
  })

  it('writes the rules of a set without layers one by one, and leaves them to the cache of the browser', () => {
    const engine = createEngine(light, { prefix: p, hasLayers: false })
    const { ThemeProvider } = bindServer(engine, requestCache)
    mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <i />
      </ThemeProvider>
    )
    expect(texts()[0]).not.toContain('@layer')
    expect(texts()[0]).toContain(`:root[data-theme="dark"],:host([data-theme="dark"]){`)
  })

  it('declares nothing under the names of a set that gives the whole base theme', () => {
    const engine = createEngine(light, { prefix: p })
    const { ThemeProvider } = bindServer(engine, requestCache)
    mount(
      <ThemeProvider
        themes={{ light, dark: { palette: { ...light.palette, ...dark.palette } } }}
        defaultTheme="light"
      >
        <i />
      </ThemeProvider>
    )
    expect(texts()[0]).toContain(
      `:where(:root),:root[data-theme="light"],:host([data-theme="light"]){--${p}-palette-primary:#0000ff;--${p}-palette-text:#111111;color-scheme:light;}`
    )
  })

  it('renders no rule of its own for a nested set that declares nothing', () => {
    const { request } = setup()
    const { ThemeProvider } = request()
    mount(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ light: {} }} defaultTheme="light">
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(styleElements().map((element) => element.dataset.href)).toEqual([
      expect.stringMatching(new RegExp(`^${p}-root-`)),
      `${p}-scope`,
    ])
  })

  it('works beside a client provider of the same engine', () => {
    const { client } = setup()
    const container = mount(
      <client.ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <i />
      </client.ThemeProvider>
    )
    expect(container.innerHTML).toBe('<i></i>')
  })
})

describe('keepRootRule with a theme set', () => {
  const set = (id: string, layered = true) => {
    const element = document.createElement('style')
    element.dataset.precedence = p
    element.dataset.href = id
    const body =
      `:where(:root){--a:1;}:root[data-theme="dark"],:host([data-theme="dark"]){--a:2;}` +
      `@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){--a:2;}}`
    element.textContent = layered ? `@layer ${p}-theme{${body}}` : body
    return element
  }
  const rules = () =>
    styleElements().flatMap((element) =>
      [...(element.sheet?.cssRules ?? [])].map((rule) => rule.cssText)
    )

  it('leaves the set of its element, and removes the set of another one, with its media rule', () => {
    const own = set(`${p}-root-own`)
    const old = set(`${p}-root-old`)
    document.head.append(old, own)
    keepRootRule(p, `${p}-root-own`, `@layer ${p}-theme{:where(:root){--a:1;}}`, document)
    expect(rules()).toHaveLength(1)
    expect(own.sheet?.cssRules).toHaveLength(1)
    expect(old.sheet?.cssRules).toHaveLength(0)
  })

  it('knows the first block of a set in every form', () => {
    const forms = [
      `:root[data-theme="a"]{--a:1;}`,
      `:host([data-theme="a"]){--a:1;}`,
      `@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){--a:1;}}`,
    ]
    const own = document.createElement('style')
    own.dataset.precedence = p
    own.dataset.href = `${p}-root-own`
    own.textContent = '.x{color:red}'
    const elements = forms.map((form, index) => {
      const element = document.createElement('style')
      element.dataset.precedence = p
      element.dataset.href = `${p}-root-${index}`
      element.textContent = `@layer ${p}-theme{${form}}`
      return element
    })
    document.head.append(...elements, own)
    keepRootRule(p, `${p}-root-own`, `@layer ${p}-theme{:where(:root){--a:1;}}`, document)
    expect(rules().filter((text) => text.includes('--a'))).toHaveLength(1)
  })
})
