import { createStyle } from '../style/createStyle'

const light = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const { ThemeProvider } = createStyle(light, { prefix: 'tt' })
const t = { light, dark }

// These are checks of the types: the elements are never rendered.
describe('the types of a ThemeProvider with themes', () => {
  it('takes the names of themes in defaultTheme, mode, colorSchemes and system, inferred from an inline literal', () => {
    const elements = [
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" />,
      <ThemeProvider themes={{ light, dark }} defaultTheme="system" />,
      <ThemeProvider
        themes={{ light, dark }}
        defaultTheme="dark"
        mode="light"
        colorSchemes={{ dark: 'dark' }}
        system={{ light: 'light', dark: 'dark' }}
        attribute="data-mode"
        storageKey="mine"
      />,
      <ThemeProvider theme={light} colorScheme="dark" isRoot />,
    ]
    expect(elements).toHaveLength(4)
  })

  it('rejects a name that is not in themes, system as a name, and what cannot go with themes', () => {
    const elements = [
      // @ts-expect-error a default that is not a name of themes
      <ThemeProvider themes={{ light, dark }} defaultTheme="contrast" />,
      // @ts-expect-error a mode that is not a name of themes
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" mode="contrast" />,
      // @ts-expect-error a color scheme for a name that is not in themes
      <ThemeProvider themes={t} defaultTheme="light" colorSchemes={{ nope: 'dark' }} />,
      // @ts-expect-error system takes names of themes
      <ThemeProvider themes={t} defaultTheme="system" system={{ light: 'a', dark: 'b' }} />,
      // @ts-expect-error system is the keyword of defaultTheme, not a name
      <ThemeProvider themes={{ light, system: dark }} defaultTheme="light" />,
      // @ts-expect-error theme and themes together
      <ThemeProvider theme={light} themes={{ light, dark }} defaultTheme="light" />,
      // @ts-expect-error isRoot with themes
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" isRoot />,
      // @ts-expect-error colorScheme with themes: colorSchemes is the prop
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" colorScheme="dark" />,
      // @ts-expect-error an attribute that is not data-
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" attribute="theme" />,
    ]
    expect(elements).toHaveLength(9)
  })
})
