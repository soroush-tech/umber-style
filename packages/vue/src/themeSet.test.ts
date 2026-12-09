import { createApp, defineComponent, h, inject, nextTick, ref, type Component } from 'vue'
import { createCache, createEngine, createMemorySheet } from '@umber-style/core'
import { createStyle } from './createStyle'
import { createThemeKeys, createThemeProvider } from './ThemeProvider'

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff' } }
const brandDark = { palette: { primary: '#ff8888' } }

function mount(component: Component) {
  const element = document.createElement('div')
  createApp(component).mount(element)
  return element
}

function setup() {
  const sheet = createMemorySheet()
  const style = createStyle(light, {
    prefix: 'vs',
    cache: createCache({ hasLayers: true, prefix: 'vs', sheet }),
  })
  const Box = style.styled('div')(({ theme }) => ({ color: theme.palette.primary }))
  const set = () => sheet.rules.filter((rule) => rule.startsWith('@layer vs-theme{'))
  return { ...style, Box, sheet, set }
}

describe('an outermost ThemeProvider with themes', () => {
  it('declares one rule for the whole set, and renders no element', () => {
    const { ThemeProvider, Box, set } = setup()
    const root = mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () => h(Box))
    )
    expect(root.children).toHaveLength(1)
    expect(set()).toEqual([
      '@layer vs-theme{:where(:root){--vs-palette-primary:#0000ff;color-scheme:light;}' +
        ':root[data-theme="light"],:host([data-theme="light"]){--vs-palette-primary:#0000ff;color-scheme:light;}' +
        ':root[data-theme="dark"],:host([data-theme="dark"]){--vs-palette-primary:#8888ff;color-scheme:dark;}}',
    ])
  })

  it('declares the set again when a theme changes, and gives the default theme to useTheme', async () => {
    const { ThemeProvider, Box, set, useTheme } = setup()
    const primary = ref('#8888ff')
    let seen: unknown
    const Probe = defineComponent({
      setup() {
        const theme = useTheme()
        return () => {
          seen = theme.value
          return h('i')
        }
      },
    })
    mount(() =>
      h(
        ThemeProvider,
        {
          themes: { light, dark: { palette: { primary: primary.value } } },
          defaultTheme: 'dark',
        },
        () => [h(Box), h(Probe)]
      )
    )
    expect(seen).toMatchObject({ palette: { primary: '#8888ff', text: '#111111' } })
    primary.value = '#123456'
    await nextTick()
    expect(set()).toHaveLength(1)
    expect(set()[0]).toContain('--vs-palette-primary:#123456')
  })

  it.each([
    ['neither theme nor themes', {}, /pass theme or themes/],
    [
      'a theme object with themes',
      { theme: light, themes: { light, dark }, defaultTheme: 'light' },
      /it is the name to show/,
    ],
    [
      'a theme that is no name',
      { theme: 'x', themes: { light, dark }, defaultTheme: 'light' },
      /theme "x" must be/,
    ],
    [
      'colorScheme with themes',
      { colorScheme: 'dark', themes: { light, dark }, defaultTheme: 'light' },
      /use colorSchemes/,
    ],
    [
      'a switchKey on the outermost',
      { switchKey: 'panel', themes: { light, dark }, defaultTheme: 'light' },
      /switchKey is for a nested/,
    ],
    [
      'a default that is no name',
      { themes: { light, dark }, defaultTheme: 'x' },
      /defaultTheme must be/,
    ],
  ])('throws a TypeError for %s', (_, props, message) => {
    const { ThemeProvider } = setup()
    const app = createApp(() => h(ThemeProvider, props as never, () => h('i')))
    app.config.warnHandler = () => undefined
    expect(() => app.mount(document.createElement('div'))).toThrow(message)
  })

  it('throws for isRoot with themes', () => {
    const { ThemeProvider } = setup()
    const app = createApp(() =>
      h(ThemeProvider, { themes: { light }, defaultTheme: 'light', isRoot: true } as never, () =>
        h('i')
      )
    )
    app.config.warnHandler = () => undefined
    expect(() => app.mount(document.createElement('div'))).toThrow(/isRoot cannot be used/)
  })
})

describe('a nested ThemeProvider with themes', () => {
  it('follows the page: no attribute, and a scope for each other name', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const root = mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { themes: { light, dark: brandDark }, defaultTheme: 'light' }, () =>
          h(Box)
        )
      )
    )
    const wrapper = root.firstElementChild as HTMLElement
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    const id = wrapper.className.split(' ')[0]
    expect(sheet.rules.find((rule) => rule.includes(`.${id}:not([data-theme])`))).toContain(
      `@scope ([data-theme="dark"]) to ([data-theme]){.${id}:not([data-theme]){--vs-palette-primary:#ff8888;}}`
    )
  })

  it('has a switch: the wrapper has the attribute of its default, also in a ThemeScope, and a script first', () => {
    const { ThemeProvider, ThemeScope, Box, sheet } = setup()
    const root = mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () =>
        h(
          ThemeProvider,
          { themes: { dark: brandDark }, defaultTheme: 'dark', switchKey: 'panel', as: 'section' },
          () => h(ThemeScope, null, () => h(Box))
        )
      )
    )
    const wrapper = root.firstElementChild as HTMLElement
    expect(wrapper.tagName).toBe('SECTION')
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
    expect(root.querySelectorAll('[data-theme="dark"]')).toHaveLength(2)
    expect(wrapper.firstElementChild?.tagName).toBe('SCRIPT')
    expect(wrapper.getAttribute('data-allow-mismatch')).toBe('attribute')
    const id = wrapper.className.split(' ')[0]
    expect(sheet.rules.find((rule) => rule.includes(`.${id}[data-theme="dark"]`))).toBe(
      `@layer vs-theme{.${id}[data-theme="dark"]{--vs-palette-primary:#ff8888;color-scheme:dark;}}`
    )
  })
})

describe('a nested ThemeProvider with themes and no defaultTheme', () => {
  const brand = { palette: { primary: '#ff0000' } }

  /** The rule of the class of the wrapper that `root` renders first. */
  const readRule = (root: HTMLElement, rules: readonly string[]) => {
    const id = (root.firstElementChild as HTMLElement).className.split(' ')[0]
    return rules.find((rule) => rule.includes(`.${id}:not([data-theme])`)) as string
  }

  it('takes the default of the page, and `system` with its media block', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const fixed = mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'dark' }, () =>
        h(ThemeProvider, { themes: { light: brand, dark: brandDark } }, () => h(Box))
      )
    )
    expect(readRule(fixed, sheet.rules)).toContain(
      ':not([data-theme]){--vs-palette-primary:#ff8888;}'
    )
    expect(readRule(fixed, sheet.rules)).toContain(
      '@scope ([data-theme="light"]) to ([data-theme])'
    )
    const system = mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'system' }, () =>
        h(ThemeProvider, { themes: { light: brand, dark: brandDark } }, () => h(Box))
      )
    )
    expect(readRule(system, sheet.rules)).toContain(
      ':not([data-theme]){--vs-palette-primary:#ff0000;}'
    )
    expect(readRule(system, sheet.rules)).toContain('@media (prefers-color-scheme: dark)')
  })

  it('takes the default of the switch area it is in', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const root = mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () =>
        h(
          ThemeProvider,
          { themes: { light, dark }, defaultTheme: 'dark', switchKey: 'panel' },
          () => h(ThemeProvider, { themes: { light: brand, dark: brandDark } }, () => h(Box))
        )
      )
    )
    const follower = root.querySelector('[data-theme] > div') as HTMLElement
    const id = follower.className.split(' ')[0]
    expect(sheet.rules.find((rule) => rule.includes(`.${id}:not([data-theme])`))).toContain(
      ':not([data-theme]){--vs-palette-primary:#ff8888;}'
    )
  })

  it('throws a TypeError for the outermost provider and for one with a switchKey', () => {
    const { ThemeProvider } = setup()
    const mountTree = (tree: () => unknown) => {
      const app = createApp(tree as never)
      app.config.warnHandler = () => undefined
      return () => app.mount(document.createElement('div'))
    }
    expect(
      mountTree(() => h(ThemeProvider, { themes: { light, dark } } as never, () => h('i')))
    ).toThrow(/defaultTheme is required on the outermost provider/)
    expect(
      mountTree(() =>
        h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () =>
          h(ThemeProvider, { themes: { light, dark }, switchKey: 'panel' } as never, () => h('i'))
        )
      )
    ).toThrow(/with a switchKey/)
  })

  it('throws for a follower under a provider with one theme', () => {
    const { ThemeProvider } = setup()
    const app = createApp(() =>
      h(ThemeProvider, { theme: light }, () =>
        h(ThemeProvider, { themes: { light, dark } } as never, () => h('i'))
      )
    )
    app.config.warnHandler = () => undefined
    expect(() => app.mount(document.createElement('div'))).toThrow(
      /no provider with themes is above/
    )
  })
})

describe('a ThemeProvider given one theme', () => {
  it('works with no set above it, and below a set, which it passes on', () => {
    const { ThemeProvider, Box, set } = setup()
    const alone = mount(() => h(ThemeProvider, { theme: light }, () => h(Box)))
    expect(alone.children).toHaveLength(1)
    mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { theme: dark }, () => h(Box))
      )
    )
    expect(set().some((rule) => rule.includes('data-theme="dark"'))).toBe(true)
  })
})

describe('a nested ThemeProvider with a name that the set above lacks', () => {
  it('starts that name from the theme above', () => {
    const { ThemeProvider, Box, set } = setup()
    mount(() =>
      h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () =>
        h(ThemeProvider, { themes: { light, extra: brandDark }, defaultTheme: 'light' }, () =>
          h(Box)
        )
      )
    )
    expect(set().some((rule) => rule.includes('@scope ([data-theme="extra"])'))).toBe(true)
    // Below a provider given one theme there is no set above.
    mount(() =>
      h(ThemeProvider, { theme: light }, () =>
        h(ThemeProvider, { themes: { light, other: brandDark }, defaultTheme: 'light' }, () =>
          h(Box)
        )
      )
    )
    expect(set().some((rule) => rule.includes('@scope ([data-theme="other"])'))).toBe(true)
  })
})

describe('the set that a provider gives below it', () => {
  it('is the set of the nearest provider given themes, with the whole theme of each name', () => {
    const engine = createEngine(light, {
      prefix: 'vk',
      cache: createCache({ hasLayers: false, prefix: 'vk', sheet: createMemorySheet() }),
    })
    const keys = createThemeKeys<typeof light>()
    const Provider = createThemeProvider(engine, keys)
    const seen: unknown[] = []
    const Probe = defineComponent({
      setup() {
        const set = inject(keys.set)
        return () => {
          seen.push(set?.value)
          return h('i')
        }
      },
    })
    mount(() =>
      h(Provider, { themes: { light, dark }, defaultTheme: 'dark', storageKey: 'mine' }, () => [
        h(Probe),
        h(Provider, { themes: { light, dark: brandDark }, defaultTheme: 'light' }, () => h(Probe)),
        h(Provider, { themes: { light, extra: brandDark }, defaultTheme: 'light' }, () => h(Probe)),
        h(Provider, { theme: light }, () =>
          h(Provider, { themes: { light }, defaultTheme: 'light' }, () => h(Probe))
        ),
      ])
    )
    expect(seen[0]).toMatchObject({
      names: ['light', 'dark'],
      defaultTheme: 'dark',
      attribute: 'data-theme',
      storageKey: 'mine',
      system: { light: 'light', dark: 'dark' },
      colorSchemes: { light: 'light', dark: 'dark' },
      themes: { dark: { palette: { primary: '#8888ff', text: '#111111' } } },
    })
    expect(seen[1]).toMatchObject({
      defaultTheme: 'light',
      themes: { dark: { palette: { primary: '#ff8888', text: '#111111' } } },
    })
    // A name the set above lacks starts from the theme above; with no set above, from the plain theme.
    expect(seen[2]).toMatchObject({
      themes: { extra: { palette: { primary: '#ff8888', text: '#111111' } } },
    })
    expect(seen[3]).toMatchObject({ themes: { light: { palette: { primary: '#0000ff' } } } })
  })
})
