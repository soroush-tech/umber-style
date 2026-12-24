import { act, render } from '@testing-library/react'
import { createElement, memo, type ReactNode } from 'react'
import { platform } from '../vitest.react-native'
import { useSelectTheme } from './index'
import { createStyle } from './style'

// A switch that follows the platform's color scheme (`'system'`), and `useSelectTheme`, its picker.

const light = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const themes = { light, dark }

afterEach(() => {
  platform.setColorScheme('light')
})

/** A memoized box that records the color it is given, and a probe of `useSelectTheme`. */
function setup(key?: string) {
  const style = createStyle(light)
  const calls: string[] = []
  const View = (props: Record<string, unknown>) => {
    calls.push((props.style as { color?: string }[]).at(-1)?.color as string)
    return createElement('view', null, props.children as ReactNode)
  }
  const Box = memo(style.styled(View)(({ theme }) => ({ color: theme.palette.primary })))
  const picker: { current?: string; themes?: readonly string[]; set?: (name: string) => void } = {}
  const Probe = () => {
    const [current, setTheme, names] = useSelectTheme(key)
    Object.assign(picker, { current, themes: names, set: setTheme })
    return null
  }
  return { ...style, Box, Probe, calls, picker }
}

describe('a switch that follows the color scheme of the platform', () => {
  it('goes system, light, dark and back, and renders again on a change only on system', () => {
    const { ThemeProvider, Box, Probe, calls, picker } = setup()
    const before = platform.countListeners()
    const { unmount } = render(
      <ThemeProvider themes={themes} system>
        <Box />
        <Probe />
      </ThemeProvider>
    )
    expect(picker).toMatchObject({ current: 'system', themes: ['light', 'dark', 'system'] })
    expect(calls.at(-1)).toBe('#0000ff')
    act(() => platform.setColorScheme('dark'))
    expect(calls.at(-1)).toBe('#8888ff')
    act(() => picker.set?.('light'))
    expect(picker.current).toBe('light')
    expect(calls.at(-1)).toBe('#0000ff')
    expect(platform.countListeners()).toBe(before)
    const rendered = calls.length
    act(() => platform.setColorScheme('light'))
    act(() => platform.setColorScheme('dark'))
    expect(calls).toHaveLength(rendered)
    act(() => picker.set?.('dark'))
    act(() => picker.set?.('system'))
    expect(picker.current).toBe('system')
    expect(calls.at(-1)).toBe('#8888ff')
    act(() => platform.setColorScheme('light'))
    expect(calls.at(-1)).toBe('#0000ff')
    unmount()
    expect(platform.countListeners()).toBe(before)
  })

  it('follows on a panel, and on a follower with a default of its own', () => {
    const { ThemeProvider, Box, Probe, calls, picker } = setup('panel')
    render(
      <ThemeProvider themes={{ pink: light, blue: dark }}>
        <ThemeProvider themes={themes} defaultTheme="system" switchKey="panel">
          <Probe />
          <ThemeProvider themes={themes} defaultTheme="system">
            <Box />
          </ThemeProvider>
        </ThemeProvider>
      </ThemeProvider>
    )
    expect(picker.current).toBe('system')
    act(() => platform.setColorScheme('dark'))
    expect(calls.at(-1)).toBe('#8888ff')
  })

  it('follows the platform from a named default once system is chosen', () => {
    const { ThemeProvider, Box, Probe, calls, picker } = setup()
    const before = platform.countListeners()
    render(
      <ThemeProvider themes={themes} defaultTheme="dark" system>
        <Box />
        <Probe />
      </ThemeProvider>
    )
    expect(picker.themes).toEqual(['light', 'dark', 'system'])
    expect(picker.current).toBeUndefined()
    expect(calls.at(-1)).toBe('#8888ff')
    expect(platform.countListeners()).toBe(before)
    act(() => picker.set?.('system'))
    expect(picker.current).toBe('system')
    expect(calls.at(-1)).toBe('#0000ff')
    act(() => platform.setColorScheme('dark'))
    expect(calls.at(-1)).toBe('#8888ff')
    act(() => picker.set?.('light'))
    expect(calls.at(-1)).toBe('#0000ff')
    expect(platform.countListeners()).toBe(before)
  })

  it('offers no system without a light and a dark theme, and listens to nothing', () => {
    const { ThemeProvider, Probe, picker } = setup()
    const before = platform.countListeners()
    render(
      <ThemeProvider themes={{ pink: light, blue: dark }}>
        <Probe />
      </ThemeProvider>
    )
    expect(picker.themes).toEqual(['pink', 'blue'])
    expect(picker.current).toBeUndefined()
    expect(platform.countListeners()).toBe(before)
  })
})

describe('the types', () => {
  it('limit setTheme to the names of the themes and system', () => {
    const useCheck = () => {
      const [current, setTheme, names] = useSelectTheme<typeof themes>()
      expectTypeOf(current).toEqualTypeOf<'light' | 'dark' | 'system' | undefined>()
      expectTypeOf(names).toEqualTypeOf<readonly ('light' | 'dark' | 'system')[]>()
      setTheme('system')
      // @ts-expect-error a name that is not in themes
      setTheme('contrast')
    }
    expect(useCheck).toBeTypeOf('function')
  })
})
