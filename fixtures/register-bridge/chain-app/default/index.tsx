// An app of the chain that registers no themes: through the fallback of the design-system layer, every
// API reads the layer's built-in theme, by each route the layers hand it on.
import {
  Box,
  Button,
  StylingButton,
  styled,
  StyleSheet,
  stylingStyled,
  StylingThemeProvider,
  stylingThemeClass,
  ThemeProvider,
  themeClass,
  useDesignTheme,
  useStylingTheme,
  useTheme,
  useValueTheme,
  valueKeyframes,
  when,
} from '@umber-fixtures/register-bridge-design'

export const texts: string[] = [
  useTheme().palette.text,
  useValueTheme().palette.text,
  useStylingTheme().palette.text,
  useDesignTheme().palette.primary,
]
// @ts-expect-error a key of the themes of another app: the built-in theme does not have it
export const accent = useTheme().palette.accent
// @ts-expect-error the same, through the styling layer
export const stylingAccent = useStylingTheme().palette.accent

export const ByName = styled('div')(({ theme }) => ({ color: theme.palette.text }))
export const ByStyling = stylingStyled('div')(({ theme }) => ({ color: theme.palette.primary }))
export const Panel = Box(({ theme }) => ({ color: theme.palette.text }))
// @ts-expect-error a key that the built-in theme does not have
export const Wrong = Box(({ theme }) => ({ color: theme.palette.accent }))
export const sheet = StyleSheet.create((theme) => ({ box: { color: theme.palette.text } }))
export const fade = valueKeyframes((theme) => ({ to: { color: theme.palette.primary } }))

// The built-in variants only, and any key of the built-in palette.
export const buttons = [<Button variant="contained" />, <StylingButton color="primary" />]
// @ts-expect-error a variant that only the themes of another app add
export const pill = <Button variant="pill" />
// @ts-expect-error not a key of the built-in palette
export const wrongColor = <StylingButton color="accent" />

export const providers = [
  <ThemeProvider theme={{ palette: { primary: '#ff0000', text: '#000000' } }} />,
  <StylingThemeProvider theme={(outer) => ({ palette: { text: outer.palette.primary } })} />,
]
export const classes: string[] = [
  themeClass({ palette: { primary: '#ff0000' } }),
  stylingThemeClass({ palette: { text: '#000000' } }),
]
export const key = when({ palette: { text: '#ffffff' } }, 'dark')
// @ts-expect-error a key that the built-in theme does not have
export const wrongClass = themeClass({ palette: { accent: '#000000' } })
