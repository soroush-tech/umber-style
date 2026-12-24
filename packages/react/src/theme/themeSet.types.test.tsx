import { createStyle } from '../style/createStyle'

const light = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const { ThemeProvider } = createStyle(light, { prefix: 'tt' })
const t = { light, dark }

import { expectTypeOf } from 'vitest'
import { useSelectTheme, useSwitchTheme } from '../hooks'

// These are checks of the types: the elements are never rendered.
describe('the types of a ThemeProvider with themes', () => {
  it('takes the names of themes in defaultTheme, theme, colorSchemes and system, inferred from an inline literal', () => {
    const elements = [
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" />,
      <ThemeProvider themes={{ light, dark }} defaultTheme="system" />,
      <ThemeProvider
        themes={{ light, dark }}
        defaultTheme="dark"
        theme="light"
        switchKey="panel"
        colorSchemes={{ dark: 'dark' }}
        system={{ light: 'light', dark: 'dark' }}
        attribute="data-mode"
        storageKey="mine"
      />,
      <ThemeProvider theme={light} colorScheme="dark" isRoot />,
      // A follower takes the default of the switch above: no defaultTheme. It is required on the outermost
      // provider and on one with a switchKey, where leaving it out is a TypeError at run time.
      <ThemeProvider themes={{ light, dark }}>
        <ThemeProvider themes={{ light, dark }} />
      </ThemeProvider>,
    ]
    expect(elements).toHaveLength(5)
  })

  it('rejects a name that is not in themes, system as a name, and what cannot go with themes', () => {
    const elements = [
      // @ts-expect-error a default that is not a name of themes
      <ThemeProvider themes={{ light, dark }} defaultTheme="contrast" />,
      // @ts-expect-error a theme that is not a name of themes
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" theme="contrast" />,
      // @ts-expect-error a switchKey is a string
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" switchKey={3} />,
      // @ts-expect-error a color scheme for a name that is not in themes
      <ThemeProvider themes={t} defaultTheme="light" colorSchemes={{ nope: 'dark' }} />,
      // @ts-expect-error system takes names of themes
      <ThemeProvider themes={t} defaultTheme="system" system={{ light: 'a', dark: 'b' }} />,
      // @ts-expect-error system is the keyword of defaultTheme, not a name
      <ThemeProvider themes={{ light, system: dark }} defaultTheme="light" />,
      // @ts-expect-error a theme object with themes: with themes the theme is a name
      <ThemeProvider theme={light} themes={{ light, dark }} defaultTheme="light" />,
      // @ts-expect-error isRoot with themes
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" isRoot />,
      // @ts-expect-error colorScheme with themes: colorSchemes is the prop
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" colorScheme="dark" />,
      // @ts-expect-error an attribute that is not data-
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" attribute="theme" />,
    ]
    expect(elements).toHaveLength(10)
  })
})

describe('the types of useSwitchTheme', () => {
  it('limits setTheme to the names of the themes with the generic', () => {
    const useCheck = () => {
      const [name, setTheme] = useSwitchTheme<typeof t>('panel')
      const typed: 'light' | 'dark' | 'system' | undefined = name
      // @ts-expect-error a name that is not in themes
      const wrong: 'contrast' | undefined = name
      setTheme('dark')
      setTheme('system')
      // @ts-expect-error a name that is not in themes
      setTheme('contrast')
      return [typed, wrong]
    }
    expect(useCheck).toBeTypeOf('function')
  })

  it('gives useSelectTheme the names of the themes and system', () => {
    const useCheck = () => {
      const [current, setTheme, themes] = useSelectTheme<typeof t>()
      expectTypeOf(current).toEqualTypeOf<'light' | 'dark' | 'system' | undefined>()
      expectTypeOf(themes).toEqualTypeOf<readonly ('light' | 'dark' | 'system')[]>()
      themes.forEach(setTheme)
      // @ts-expect-error a name that is not in themes
      setTheme('contrast')
    }
    expect(useCheck).toBeTypeOf('function')
  })

  it('takes any string with no generic, and the page with no key', () => {
    const useCheck = () => {
      const [name, setTheme] = useSwitchTheme()
      const typed: string | undefined = name
      setTheme('anything')
      // @ts-expect-error a name is a string
      setTheme(3)
      return typed
    }
    expect(useCheck).toBeTypeOf('function')
  })
})
