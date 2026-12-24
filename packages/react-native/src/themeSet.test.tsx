import { render } from '@testing-library/react'
import { createElement, useContext, type ReactNode } from 'react'
import { Appearance } from 'react-native'
import { createStyle } from './style'
import { createThemeValue } from './theme'

const light = { palette: { primary: '#0000ff', text: '#111111' } }
const dark = { palette: { primary: '#8888ff' } }
const contrast = { palette: { primary: '#000000' } }

const getScheme = vi.mocked(Appearance.getColorScheme)

afterEach(() => getScheme.mockReturnValue('light'))

/** A stand-in for a native component that records the props it gets. */
function createStandIn() {
  const calls: Record<string, unknown>[] = []
  const View = (props: Record<string, unknown>) => {
    calls.push(props)
    return createElement('view', null, props.children as ReactNode)
  }
  return { View, calls }
}

/** What the color of a component below the providers is. */
function setup() {
  const style = createStyle(light)
  const { View, calls } = createStandIn()
  const Box = style.styled(View)(({ theme }) => ({ color: theme.palette.primary }))
  const colors = () => calls.map((call) => (call.style as { color?: string }[]).at(-1)?.color)
  return { ...style, Box, colors }
}

describe('the provider with themes on React Native', () => {
  it('shows the default theme, with no element', () => {
    const { ThemeProvider, Box, colors } = setup()
    const { container } = render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <Box />
      </ThemeProvider>
    )
    expect(container.children).toHaveLength(1)
    expect(colors()).toEqual(['#8888ff'])
  })

  it('shows the name that the platform color scheme picks for system, read at each render', () => {
    const { ThemeProvider, Box, colors } = setup()
    getScheme.mockReturnValue('dark')
    const app = () => (
      <ThemeProvider themes={{ light, dark }} defaultTheme="system">
        <Box />
      </ThemeProvider>
    )
    const { rerender } = render(app())
    getScheme.mockReturnValue('light')
    rerender(app())
    expect(colors()).toEqual(['#8888ff', '#0000ff'])
  })

  it('shows the name above in a provider that follows, its own default where it lacks it', () => {
    const { ThemeProvider, Box, colors } = setup()
    render(
      <ThemeProvider themes={{ light, dark, contrast }} defaultTheme="contrast">
        <ThemeProvider themes={{ light, contrast: dark }} defaultTheme="light">
          <Box />
        </ThemeProvider>
        <ThemeProvider themes={{ light, dark }} defaultTheme="light" theme="dark">
          <Box />
        </ThemeProvider>
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <Box />
        </ThemeProvider>
      </ThemeProvider>
    )
    // The first follows "contrast", which it has; the second is told "dark"; the third lacks "contrast", so it shows its own default.
    expect(colors()).toEqual(['#8888ff', '#8888ff', '#0000ff'])
  })

  it('merges a nested set over the whole theme of each name above', () => {
    const { ThemeProvider, Box, colors, useTheme } = setup()
    const seen: unknown[] = []
    const Probe = () => {
      seen.push(useTheme())
      return <Box />
    }
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
        <ThemeProvider
          themes={{ dark: { palette: { text: '#fff' } } }}
          defaultTheme="dark"
          switchKey="panel"
        >
          <Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(seen[0]).toMatchObject({ palette: { primary: '#8888ff', text: '#fff' } })
    expect(colors()).toEqual(['#8888ff'])
  })

  it('gives whenScheme the color scheme of the name shown, and the scheme above where a name has none', () => {
    const { ThemeProvider, styled, whenScheme } = setup()
    const { View, calls } = createStandIn()
    const Tinted = styled(View)({
      color: 'red',
      [whenScheme('dark')]: { color: 'blue' },
    } as never)
    render(
      <ThemeProvider themes={{ light, dark, contrast }} defaultTheme="dark">
        <Tinted />
        <ThemeProvider themes={{ contrast }} defaultTheme="contrast" switchKey="panel">
          <Tinted />
        </ThemeProvider>
        <ThemeProvider theme={contrast} colorScheme="light">
          <Tinted />
        </ThemeProvider>
      </ThemeProvider>
    )
    const colors = calls.map((call) => JSON.stringify(call.style))
    expect(colors[0]).toContain('blue')
    expect(colors[1]).toContain('blue')
    expect(colors[2]).not.toContain('blue')
  })

  it('gives when(name) the name shown: the page, a follower, a switch of its own, and one inside a provider given a theme', () => {
    const { ThemeProvider, styled, when } = setup()
    const { View, calls } = createStandIn()
    const Moon = styled(View)({ opacity: 0, [when('dark')]: { opacity: 1 } } as never)
    render(
      <>
        <Moon />
        <ThemeProvider themes={{ light, dark }} defaultTheme="dark">
          <Moon />
          <ThemeProvider themes={{ light, dark }} defaultTheme="light">
            <Moon />
          </ThemeProvider>
          <ThemeProvider themes={{ light, dark }} defaultTheme="light" switchKey="panel">
            <Moon />
          </ThemeProvider>
          <ThemeProvider theme={contrast}>
            <Moon />
          </ThemeProvider>
        </ThemeProvider>
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <Moon />
        </ThemeProvider>
      </>
    )
    expect(calls.map((call) => (call.style as { opacity: number }[]).at(-1)?.opacity)).toEqual([
      0, 1, 1, 0, 1, 0,
    ])
  })

  it('passes its set below, with the name shown and the whole theme of each name; a provider given one theme passes it on', () => {
    const { ThemeValueProvider, SetContext } = createThemeValue(
      { baseTheme: light },
      (theme: typeof light) => theme as never
    )
    const sets: unknown[] = []
    const Probe = () => {
      sets.push(useContext(SetContext))
      return null
    }
    render(
      <ThemeValueProvider themes={{ light, dark }} defaultTheme="dark" storageKey="mine">
        <Probe />
        <ThemeValueProvider theme={contrast}>
          <Probe />
        </ThemeValueProvider>
      </ThemeValueProvider>
    )
    expect(sets[0]).toMatchObject({
      name: 'dark',
      names: ['light', 'dark'],
      storageKey: 'mine',
      themes: { dark: { palette: { primary: '#8888ff', text: '#111111' } } },
    })
    expect(sets[1]).toBe(sets[0])
  })

  it('takes the default of the page in a follower given none: fixed, and the platform choice for system', () => {
    const { ThemeProvider, Box, colors } = setup()
    // Unmounted before the next one: two mounted providers would hold the switch of the page.
    const first = render(
      <ThemeProvider themes={{ light, dark, contrast }} defaultTheme="contrast">
        <ThemeProvider themes={{ light, contrast: dark }}>
          <Box />
        </ThemeProvider>
      </ThemeProvider>
    )
    first.unmount()
    getScheme.mockReturnValue('dark')
    render(
      <ThemeProvider themes={{ light, dark }} defaultTheme="system">
        <ThemeProvider themes={{ light: contrast, dark }}>
          <Box />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(colors()).toEqual(['#8888ff', '#8888ff'])
  })

  it('takes the default of the switch area it is in, and passes it on', () => {
    const { ThemeValueProvider, SetContext } = createThemeValue(
      { baseTheme: light },
      (theme: typeof light) => theme as never
    )
    const sets: { defaultTheme: string }[] = []
    const Probe = () => {
      sets.push(useContext(SetContext) as { defaultTheme: string })
      return null
    }
    render(
      <ThemeValueProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeValueProvider themes={{ light, dark }} defaultTheme="dark" switchKey="panel">
          <ThemeValueProvider themes={{ light, dark }}>
            <Probe />
            <ThemeValueProvider themes={{ light, dark }}>
              <Probe />
            </ThemeValueProvider>
          </ThemeValueProvider>
        </ThemeValueProvider>
      </ThemeValueProvider>
    )
    expect(sets.map((set) => set.defaultTheme)).toEqual(['dark', 'dark'])
  })

  it('throws a TypeError for a missing defaultTheme on a switchKey only', () => {
    const { ThemeProvider } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<ThemeProvider themes={{ light, dark }} />)).not.toThrow()
    expect(() =>
      render(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <ThemeProvider themes={{ light, dark }} switchKey="panel" />
        </ThemeProvider>
      )
    ).toThrow(/with a switchKey/)
  })

  it.each([
    ['a theme object with themes', { theme: light }, /it is the name to show/],
    ['a theme that is no name', { theme: 'x' }, /theme "x" must be/],
    ['isRoot', { isRoot: true }, /isRoot cannot be used/],
    ['colorScheme', { colorScheme: 'dark' }, /use colorSchemes/],
    ['switchKey on the outermost', { switchKey: 'p' }, /switchKey is for a nested/],
    ['a default that is no name', { defaultTheme: 'x' }, /defaultTheme must be/],
  ])('throws a TypeError for %s', (_, change, message) => {
    const { ThemeProvider } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const props = { themes: { light, dark }, defaultTheme: 'light', ...change }
    expect(() => render(createElement(ThemeProvider as never, props as never))).toThrow(message)
  })
})
