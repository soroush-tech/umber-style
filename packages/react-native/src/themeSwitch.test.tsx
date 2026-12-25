import { act, render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { Appearance } from 'react-native'
import { useSwitchTheme } from './index'
import { createStyle } from './style'

const light = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const themes = { light, dark }
const panel = {
  light: { palette: { primary: '#aa0000' } },
  dark: { palette: { primary: '#00aaaa' } },
}

const getScheme = vi.mocked(Appearance.getColorScheme)

afterEach(() => {
  getScheme.mockReturnValue('light')
  vi.unstubAllEnvs()
})

/** A stand-in for a native component that records the color it is given. */
function setup() {
  const style = createStyle(light)
  const calls: string[] = []
  const View = (props: Record<string, unknown>) => {
    calls.push((props.style as { color?: string }[]).at(-1)?.color as string)
    return createElement('view', null, props.children as ReactNode)
  }
  const Box = style.styled(View)(({ theme }) => ({ color: theme.palette.primary }))
  return { ...style, Box, calls }
}

/** Reads a switch and gives its setter to the test. */
function createProbe(key?: string) {
  const setters: ((name: string) => void)[] = []
  const names: unknown[] = []
  const Probe = () => {
    const [name, setTheme] = useSwitchTheme(key)
    setters.push(setTheme)
    names.push(name)
    return null
  }
  return { Probe, setters, names }
}

describe('the switch of the page', () => {
  it('reports the name of a named default while nothing is chosen, on a panel too', () => {
    const { ThemeProvider } = setup()
    const page = createProbe()
    const own = createProbe('panel')
    render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <page.Probe />
        <ThemeProvider themes={panel} defaultTheme="dark" switchKey="panel">
          <own.Probe />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(page.names.at(-1)).toBe('light')
    expect(own.names.at(-1)).toBe('dark')
  })

  it('shows the chosen name, renders what reads the theme again, and reports the name', () => {
    const { ThemeProvider, Box, calls } = setup()
    const { Probe, setters, names } = createProbe()
    render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Box />
        <Probe />
      </ThemeProvider>
    )
    expect(names.at(-1)).toBe('light')
    act(() => setters[0]('dark'))
    expect(names.at(-1)).toBe('dark')
    // The theme reaches a styled component through context, so it renders again with the new values.
    expect(calls).toEqual(['#0000ff', '#8888ff'])
  })

  it('follows the platform for system only while nothing is chosen', () => {
    const { ThemeProvider, Box, calls } = setup()
    const { Probe, setters } = createProbe()
    getScheme.mockReturnValue('dark')
    const app = () => (
      <ThemeProvider themes={themes} defaultTheme="system">
        <Box />
        <Probe />
      </ThemeProvider>
    )
    const { rerender } = render(app())
    act(() => setters[0]('light'))
    getScheme.mockReturnValue('dark')
    rerender(app())
    expect(calls[0]).toBe('#8888ff')
    expect(calls.at(-1)).toBe('#0000ff')
  })

  it('is controlled by a theme prop, which the switch does not change, and which the hook reports', () => {
    const { ThemeProvider, Box, calls } = setup()
    const { Probe, setters, names } = createProbe()
    const app = (name: 'light' | 'dark') => (
      <ThemeProvider themes={themes} defaultTheme="light" theme={name}>
        <Box />
        <Probe />
      </ThemeProvider>
    )
    const { rerender } = render(app('dark'))
    expect(names.at(-1)).toBe('dark')
    act(() => setters[0]('light'))
    expect(calls.at(-1)).toBe('#8888ff')
    expect(names.at(-1)).toBe('dark')
    rerender(app('light'))
    expect(names.at(-1)).toBe('light')
    expect(calls.at(-1)).toBe('#0000ff')
  })

  it('ignores a name that the set does not have, with a warning in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ThemeProvider } = setup()
    const { Probe, setters, names } = createProbe()
    render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
      </ThemeProvider>
    )
    act(() => setters[0]('sepia'))
    expect(names.at(-1)).toBe('light')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"sepia" is not one of the names'))
    warn.mockRestore()
  })

  it('stops holding the switch when the provider unmounts', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { ThemeProvider } = setup()
    const { Probe, setters } = createProbe()
    const { unmount } = render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Probe />
      </ThemeProvider>
    )
    unmount()
    setters[0]('dark')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no ThemeProvider holds the switch'))
    warn.mockRestore()
  })

  it('ignores a stored name that the set does not have', () => {
    const { ThemeProvider, Box, calls } = setup()
    const first = createProbe()
    const { unmount } = render(
      <ThemeProvider themes={{ light, dark, extra: dark }} defaultTheme="light">
        <first.Probe />
      </ThemeProvider>
    )
    act(() => first.setters[0]('extra'))
    unmount()
    render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <Box />
      </ThemeProvider>
    )
    expect(calls.at(-1)).toBe('#0000ff')
  })
})

describe('the switch of a nested provider', () => {
  it('has its own switch, independent of the page, and a follower inside it follows it', () => {
    const { ThemeProvider, Box, calls } = setup()
    const page = createProbe()
    const own = createProbe('panel')
    render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <page.Probe />
        <ThemeProvider themes={panel} defaultTheme="light" switchKey="panel">
          <own.Probe />
          <ThemeProvider themes={{ light, dark }} defaultTheme="light">
            <Box />
          </ThemeProvider>
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(calls.at(-1)).toBe('#0000ff')
    act(() => own.setters[0]('dark'))
    expect(calls.at(-1)).toBe('#8888ff')
    expect(page.names.at(-1)).toBe('light')
    act(() => page.setters[0]('dark'))
    expect(own.names.at(-1)).toBe('dark')
    expect(page.names.at(-1)).toBe('dark')
  })

  it('shows the whole theme of the chosen name over the page theme of that name', () => {
    const { ThemeProvider, useTheme } = setup()
    const own = createProbe('panel')
    const seen: unknown[] = []
    const Reader = () => {
      seen.push(useTheme())
      return null
    }
    render(
      <ThemeProvider themes={themes} defaultTheme="light">
        <ThemeProvider
          themes={{ dark: { palette: { primary: '#fff' } } }}
          defaultTheme="dark"
          switchKey="panel"
        >
          <own.Probe />
          <Reader />
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(seen.at(-1)).toMatchObject({ palette: { primary: '#fff' } })
  })
})
