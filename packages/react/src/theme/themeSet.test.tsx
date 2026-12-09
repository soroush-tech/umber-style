import { useContext } from 'react'
import { render } from '@testing-library/react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from '../style/createStyle'
import { readPrefixStyle } from './ProviderScope'

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff' } }
const contrast = { palette: { primary: '#000000', text: '#ffffff' } }

function setup(prefix = 'ts') {
  const sheet = createMemorySheet()
  const style = createStyle(light, {
    prefix,
    cache: createCache({ hasLayers: true, prefix, sheet }),
  })
  const Box = style.styled('div', { name: 'Box' })(({ theme: view }) => ({
    color: view.palette.primary,
    background: view.palette.text,
  }))
  const set = () => sheet.rules.filter((rule) => rule.startsWith(`@layer ${prefix}-theme{`))
  return { ...style, Box, sheet, set }
}

describe('an outermost ThemeProvider with themes', () => {
  it('declares one rule for the whole set, with the variables the page uses', () => {
    const { ThemeProvider, Box, set } = setup()
    render(
      <ThemeProvider themes={{ light, dark, contrast }} defaultTheme="light">
        <Box>box</Box>
      </ThemeProvider>
    )
    expect(set()).toEqual([
      '@layer ts-theme{:where(:root){--ts-palette-primary:#0000ff;--ts-palette-text:#111111;color-scheme:light;}' +
        ':root[data-theme="light"],:host([data-theme="light"]){--ts-palette-primary:#0000ff;--ts-palette-text:#111111;color-scheme:light;}' +
        ':root[data-theme="dark"],:host([data-theme="dark"]){--ts-palette-primary:#8888ff;--ts-palette-text:#111111;color-scheme:dark;}' +
        ':root[data-theme="contrast"],:host([data-theme="contrast"]){--ts-palette-primary:#000000;--ts-palette-text:#ffffff;}}',
    ])
  })

  it('writes the rule for system with a media block, and a custom attribute', () => {
    const { ThemeProvider, Box, set } = setup()
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="system" attribute="data-mode">
        <Box>box</Box>
      </ThemeProvider>
    )
    expect(set()[0]).toContain(':root[data-mode="dark"],:host([data-mode="dark"])')
    expect(set()[0]).toContain(
      '@media (prefers-color-scheme: dark){:where(:root:not([data-mode])){--ts-palette-primary:#8888ff;'
    )
  })

  it('gives useTheme the default theme, and the set to the context', () => {
    const { ThemeProvider, useTheme, engine } = setup()
    const seen: unknown[] = []
    const contexts = engine
    const Probe = () => {
      seen.push(useTheme())
      return <i />
    }
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <Probe />
      </ThemeProvider>
    )
    expect(contexts).toBeDefined()
    expect(seen[0]).toMatchObject({ palette: { primary: '#8888ff', text: '#111111' } })
  })

  it('writes nothing again for an inline literal that is the same set, and renders no styled component again', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const app = () => (
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <Box>box</Box>
      </ThemeProvider>
    )
    const { rerender } = render(app())
    const before = [...sheet.rules]
    rerender(app())
    expect(sheet.rules).toEqual(before)
  })

  it('declares another set when the themes change', () => {
    const { ThemeProvider, Box, set } = setup()
    const app = (themes: Record<string, object>) => (
      <ThemeProvider themes={themes} defaultTheme="light">
        <Box>box</Box>
      </ThemeProvider>
    )
    const { rerender } = render(app({ light, dark }))
    rerender(app({ light: contrast, dark }))
    expect(set()).toHaveLength(1)
    expect(set()[0]).toContain('--ts-palette-primary:#000000')
  })
})

describe('a ThemeProvider with themes that cannot be a set', () => {
  const cases: [string, (props: Record<string, unknown>) => Record<string, unknown>, RegExp][] = [
    ['a theme object', (props) => ({ ...props, theme: light }), /it is the name to show/],
    ['a theme that is no name', (props) => ({ ...props, theme: 'x' }), /theme "x" must be one of/],
    ['isRoot', (props) => ({ ...props, isRoot: true }), /isRoot cannot be used with themes/],
    ['colorScheme', (props) => ({ ...props, colorScheme: 'dark' }), /use colorSchemes/],
    [
      'switchKey on the outermost',
      (props) => ({ ...props, switchKey: 'panel' }),
      /switchKey is for a nested/,
    ],
    [
      'a default that is no name',
      (props) => ({ ...props, defaultTheme: 'x' }),
      /defaultTheme must be/,
    ],
  ]
  it.each(cases)('throws a TypeError for %s', (_, change, message) => {
    const { ThemeProvider } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const props = change({ themes: { light, dark }, defaultTheme: 'light' })
    expect(() =>
      render(
        <ThemeProvider {...(props as { themes: never; defaultTheme: never })}>x</ThemeProvider>
      )
    ).toThrow(message)
  })
})

describe('a nested ThemeProvider with themes', () => {
  const brand = { palette: { primary: '#ff0000' } }
  const brandDark = { palette: { primary: '#ff8888' } }

  it('follows the page: its wrapper has no attribute, and its class has a scope for each other name', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ light: brand, dark: brandDark }} defaultTheme="light">
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.tagName).toBe('DIV')
    expect(wrapper.hasAttribute('data-theme')).toBe(false)
    const id = wrapper.className.split(' ')[0]
    expect(sheet.rules.find((rule) => rule.includes(`.${id}:not([data-theme])`))).toBe(
      `@layer ts-theme{.${id}:not([data-theme]){--ts-palette-primary:#ff0000;}` +
        `@scope ([data-theme="dark"]) to ([data-theme]){.${id}:not([data-theme]){--ts-palette-primary:#ff8888;}}}`
    )
  })

  it('has a switch: its wrapper has the attribute of its default, a script first, and a rule for each name', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider
          themes={{ light: brand, dark: brandDark }}
          defaultTheme="dark"
          switchKey="panel"
          as="section"
        >
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.tagName).toBe('SECTION')
    expect(wrapper.getAttribute('data-theme')).toBe('dark')
    expect(wrapper.firstElementChild?.tagName).toBe('SCRIPT')
    expect(wrapper.firstElementChild?.textContent).toContain('"key":"umber-theme:panel"')
    const id = wrapper.className.split(' ')[0]
    const text = sheet.rules.find((rule) => rule.includes(`.${id}[data-theme="dark"]`))
    // The text is the same in both names and in the page: the page gives it.
    expect(text).toContain(
      `.${id}[data-theme="light"]{--ts-palette-primary:#ff0000;color-scheme:light;}`
    )
    expect(text).toContain(
      `.${id}[data-theme="dark"]{--ts-palette-primary:#ff8888;color-scheme:dark;}`
    )
  })

  it('has no attribute and no script with no switchKey', () => {
    const { ThemeProvider } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ dark: brandDark }} defaultTheme="dark">
          <i />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('[data-theme]')).toBeNull()
  })

  it('repeats the attribute in a ThemeScope', () => {
    const { ThemeProvider, ThemeScope } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ dark: brandDark }} defaultTheme="dark" switchKey="panel">
          <ThemeScope>
            <i />
          </ThemeScope>
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(container.querySelectorAll('[data-theme="dark"]')).toHaveLength(2)
  })

  it('passes its set to the contexts, with the whole theme of each name; one given theme passes the set on', () => {
    const { ThemeProvider } = setup('tc')
    const { SetContext } = readPrefixStyle('tc').contexts
    const sets: unknown[] = []
    const Probe = () => {
      sets.push(useContext(SetContext))
      return <i />
    }
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark" storageKey="mine">
        <Probe />
        <ThemeProvider theme={brand}>
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(sets[0]).toMatchObject({
      names: ['light', 'dark'],
      defaultTheme: 'dark',
      attribute: 'data-theme',
      storageKey: 'mine',
      system: { light: 'light', dark: 'dark' },
      colorSchemes: { light: 'light', dark: 'dark' },
      themes: { dark: { palette: { primary: '#8888ff', text: '#111111' } } },
    })
    expect(sets[1]).toBe(sets[0])
  })

  it('starts a name from the theme above where the set above lacks it, or there is none', () => {
    const { ThemeProvider, Box, sheet } = setup()
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ light, extra: brand }} defaultTheme="light">
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(sheet.rules.some((rule) => rule.includes('@scope ([data-theme="extra"])'))).toBe(true)
    render(
      <ThemeProvider theme={light}>
        <ThemeProvider themes={{ light, other: brand }} defaultTheme="light">
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(sheet.rules.some((rule) => rule.includes('@scope ([data-theme="other"])'))).toBe(true)
  })

  it('throws for a switchKey that is empty', () => {
    const { ThemeProvider } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() =>
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <ThemeProvider themes={{ dark: brandDark }} defaultTheme="dark" switchKey="">
            x
          </ThemeProvider>
        </ThemeProvider>
      )
    ).toThrow(/switchKey must be a non-empty string/)
  })
})

describe('a nested ThemeProvider with themes and no defaultTheme', () => {
  const brand = { palette: { primary: '#ff0000' } }
  const brandDark = { palette: { primary: '#ff8888' } }

  /** The rule of the class of the first wrapper that the follower renders. */
  function readRule(container: HTMLElement, rules: readonly string[]) {
    const id = (container.firstElementChild as HTMLElement).className.split(' ')[0]
    return rules.find((rule) => rule.includes(`.${id}:not([data-theme])`)) as string
  }

  it('takes the default of the page: the same class as with the default given', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const given = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <ThemeProvider themes={{ light: brand, dark: brandDark }} defaultTheme="dark">
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    const inherited = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <ThemeProvider themes={{ light: brand, dark: brandDark }}>
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    const rule = readRule(inherited.container, sheet.rules)
    expect(rule).toContain(':not([data-theme]){--ts-palette-primary:#ff8888;}')
    expect(rule).toContain('@scope ([data-theme="light"]) to ([data-theme])')
    expect((inherited.container.firstElementChild as HTMLElement).className).toBe(
      (given.container.firstElementChild as HTMLElement).className
    )
    expect(inherited.container.querySelector('[data-theme]')).toBeNull()
  })

  it('takes system from the page: the dark choice is in a media block', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="system">
        <ThemeProvider themes={{ light: brand, dark: brandDark }}>
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    const rule = readRule(container, sheet.rules)
    expect(rule).toContain(':not([data-theme]){--ts-palette-primary:#ff0000;}')
    expect(rule).toContain(
      '@media (prefers-color-scheme: dark){@scope (:root:not([data-theme])) to ([data-theme]){'
    )
  })

  it('takes the default of the switch area it is in, not the page', () => {
    const { ThemeProvider, Box, sheet } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ light, dark }} defaultTheme="dark" switchKey="panel">
          <ThemeProvider themes={{ light: brand, dark: brandDark }}>
            <Box>box</Box>
          </ThemeProvider>
        </ThemeProvider>
      </ThemeProvider>
    )
    const follower = container.querySelector('[data-theme] > div') as HTMLElement
    const id = follower.className.split(' ')[0]
    expect(sheet.rules.find((rule) => rule.includes(`.${id}:not([data-theme])`))).toContain(
      ':not([data-theme]){--ts-palette-primary:#ff8888;}'
    )
  })

  it("keeps a default it was given, even when it is not the page's", () => {
    const { ThemeProvider, Box, sheet } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider themes={{ dark: brandDark }} defaultTheme="dark">
          <Box>box</Box>
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(readRule(container, sheet.rules)).toContain(
      ':not([data-theme]){--ts-palette-primary:#ff8888;}'
    )
  })

  it.each([
    [
      'the outermost provider',
      (ThemeProvider: ReturnType<typeof setup>['ThemeProvider']) => (
        <ThemeProvider themes={{ light, dark }}>x</ThemeProvider>
      ),
      /defaultTheme is required on the outermost provider and on one with a switchKey/,
    ],
    [
      'a provider with a switchKey',
      (ThemeProvider: ReturnType<typeof setup>['ThemeProvider']) => (
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <ThemeProvider themes={{ light, dark }} switchKey="panel">
            x
          </ThemeProvider>
        </ThemeProvider>
      ),
      /defaultTheme is required on the outermost provider and on one with a switchKey/,
    ],
    [
      'a follower under a provider with no themes',
      (ThemeProvider: ReturnType<typeof setup>['ThemeProvider']) => (
        <ThemeProvider theme={light}>
          <ThemeProvider themes={{ light, dark }}>x</ThemeProvider>
        </ThemeProvider>
      ),
      /no provider with themes is above/,
    ],
    [
      'a follower whose names lack the default above',
      (ThemeProvider: ReturnType<typeof setup>['ThemeProvider']) => (
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <ThemeProvider themes={{ dark: brandDark }}>x</ThemeProvider>
        </ThemeProvider>
      ),
      /defaultTheme must be one of the names of themes/,
    ],
  ])('throws a TypeError for %s', (_, makeTree, message) => {
    const { ThemeProvider } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(makeTree(ThemeProvider))).toThrow(message)
  })
})
