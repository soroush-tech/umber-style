// The app at the end of the chain: it depends on the design-system layer alone (under pnpm it cannot
// resolve the styling layer or UmberStyle), reads the built declarations of both layers, and fills the
// registry of the design-system layer with its themes. Every API reaches it through the layers, by
// each route they hand it on, and reads the shape of those themes: a key both themes have, never one
// that only one has, never one that none has.
import {
  Box,
  Button,
  designSpan,
  defineThemes,
  Global,
  globalStyles,
  keyframes,
  OwnButton,
  styled,
  StyleSheet,
  StylingBox,
  StylingButton,
  StylingGlobal,
  stylingGlobalStyles,
  stylingKeyframes,
  stylingSpan,
  stylingStyled,
  StylingStyleSheet,
  StylingThemeProvider,
  stylingThemeClass,
  stylingWhen,
  stylingWithStyle,
  stylingWithTheme,
  ThemeProvider,
  themeClass,
  useDesignTheme,
  useStyle,
  useStylingTheme,
  useStylingValueTheme,
  useTheme,
  useValueTheme,
  ValueGlobal,
  valueGlobalStyles,
  valueKeyframes,
  valueStyled,
  ValueStyleSheet,
  ValueThemeProvider,
  valueThemeClass,
  valueWhen,
  valueWithStyle,
  valueWithTheme,
  when,
  withStyle,
  withTheme,
} from '@umber-fixtures/register-bridge-design'

const light = {
  palette: { primary: '#0000ff', text: '#000000', accent: '#ff00ff' },
  onlyLight: 'l',
}
const dark = { palette: { primary: '#ffffff', text: '#ffffff', accent: '#00ffff' }, onlyDark: 'd' }
export const themes = defineThemes(
  { light, dark },
  { Button: { variants: [{ props: { variant: 'pill' }, style: { borderRadius: 999 } }] } }
)

// The one line of the app: it fills the registry of the design-system layer, never UmberStyle's own.
declare module '@umber-fixtures/register-bridge-design' {
  interface Register {
    themes: typeof themes
  }
}

// useTheme: by `export { }`, as a value, through the styling layer, and in wrappers of both layers.
export const accents: string[] = [
  useTheme().palette.accent,
  useValueTheme().palette.accent,
  useStylingValueTheme().palette.accent,
  useStylingTheme().palette.accent,
  useDesignTheme().palette.accent,
]
// @ts-expect-error a key that no theme has
export const missing = useTheme().palette.nope
// @ts-expect-error a key that only one theme has
export const onlyLight = useValueTheme().onlyLight
// @ts-expect-error a key that only one theme has, through the styling layer
export const stylingOnlyDark = useStylingTheme().onlyDark
// @ts-expect-error a key that only one theme has, in the wrapper of the design-system layer
export const designOnlyLight = useDesignTheme().onlyLight

// styled and its callbacks, by every route: a factory called, a tag shorthand, a part kept by a layer.
export const ByName = styled('div')(({ theme }) => ({ color: theme.palette.accent }))
export const ByValue = valueStyled('div')(({ theme }) => ({ color: theme.palette.accent }))
export const ByStyling = stylingStyled('div')(({ theme }) => ({ color: theme.palette.accent }))
export const Span = styled.span(({ theme }) => ({ color: theme.palette.accent }))
export const ValueSpan = valueStyled.span(({ theme }) => ({ color: theme.palette.accent }))
export const Panel = Box(({ theme }) => ({ color: theme.palette.accent }))
export const StylingPanel = StylingBox(({ theme }) => ({ color: theme.palette.accent }))
export const DesignLabel = designSpan(({ theme }) => ({ color: theme.palette.accent }))
export const StylingLabel = stylingSpan(({ theme }) => ({ color: theme.palette.accent }))
export const Toned = styled('p')<{ tone: 'accent' | 'text' }>(({ theme, tone }) => ({
  color: theme.palette[tone],
}))
export const Heading = valueStyled('h1')`
  color: ${({ theme }) => theme.palette.accent};
`
// @ts-expect-error a key that no theme has
export const Wrong = styled('div')(({ theme }) => ({ color: theme.palette.nope }))
// @ts-expect-error a key that only one theme has, in a part kept by the design-system layer
export const WrongPanel = Box(({ theme }) => ({ color: theme.onlyDark }))
// @ts-expect-error a key that only one theme has, through the styling layer
export const WrongStyling = stylingStyled('div')(({ theme }) => ({ color: theme.onlyLight }))

// Components of the design-system layer: hand-written props, and inferred through either styled.
export const buttons = [
  <Button variant="pill" />,
  <StylingButton variant="pill" color="accent" />,
  <OwnButton variant="contained" color="text" />,
]
// @ts-expect-error not a variant of any theme
export const wrongVariant = <Button variant="nope" />
// @ts-expect-error not a key of the palette
export const wrongColor = <StylingButton color="nope" />
// @ts-expect-error not a variant of any theme
export const wrongOwnVariant = <OwnButton variant="nope" />

// StyleSheet.create: an object sheet, a function sheet, and their handles in the style prop.
export const objectSheet = StyleSheet.create({ box: { padding: 4 } })
export const sheet = StyleSheet.create((theme) => ({ box: { color: theme.palette.accent } }))
export const valueSheet = ValueStyleSheet.create((theme) => ({
  box: { color: theme.palette.accent },
}))
export const stylingSheet = StylingStyleSheet.create((theme) => ({
  box: { color: theme.palette.accent },
}))
// @ts-expect-error a key that only one theme has
export const wrongSheet = StyleSheet.create((theme) => ({ box: { color: theme.onlyDark } }))
export const handles = [
  <Panel style={objectSheet.box} />,
  <Panel style={sheet.box} />,
  <ByName style={valueSheet.box} />,
  <StylingPanel style={stylingSheet.box} />,
]
export const useSheet = () => useStyle(sheet)

// withTheme: a component that takes the theme of the app, by every route.
function Card(props: { theme: { palette: { accent: string } }; title: string }) {
  return <section title={props.title}>{props.theme.palette.accent}</section>
}
export const ThemedCards = [withTheme(Card), valueWithTheme(Card), stylingWithTheme(Card)]
function WrongCard(props: { theme: { palette: { nope: string } } }) {
  return <section>{props.theme.palette.nope}</section>
}
// @ts-expect-error a component whose theme is not the theme of the app
export const WrongThemed = withTheme(WrongCard)
// @ts-expect-error the same, through the styling layer
export const WrongStylingThemed = stylingWithTheme(WrongCard)

// withStyle: a sheet given to a component that takes its entries.
function Field(props: { styles: typeof objectSheet; label: string }) {
  return <Panel style={props.styles.box}>{props.label}</Panel>
}
export const StyledFields = [
  withStyle(objectSheet)(Field),
  valueWithStyle(objectSheet)(Field),
  stylingWithStyle(sheet)(Field),
]

// globalStyles, keyframes and Global: each callback reads the theme of the app.
export const globals = [
  globalStyles((theme) => ({ body: { color: theme.palette.accent } })),
  valueGlobalStyles((theme) => ({ body: { color: theme.palette.accent } })),
  stylingGlobalStyles((theme) => ({ body: { color: theme.palette.accent } })),
]
// @ts-expect-error a key that no theme has
export const wrongGlobals = globalStyles((theme) => ({ body: { color: theme.palette.nope } }))
export const motions = [
  keyframes((theme) => ({ to: { color: theme.palette.accent } })),
  valueKeyframes((theme) => ({ to: { color: theme.palette.accent } })),
  stylingKeyframes((theme) => ({ to: { color: theme.palette.accent } })),
]
// @ts-expect-error a key that only one theme has
export const wrongMotion = stylingKeyframes((theme) => ({ to: { color: theme.onlyLight } }))
export const globalElements = [
  <Global styles={(theme) => ({ body: { color: theme.palette.accent } })} />,
  <ValueGlobal styles={(theme) => ({ body: { color: theme.palette.accent } })} />,
  <StylingGlobal styles={(theme) => ({ body: { color: theme.palette.accent } })} />,
]
// @ts-expect-error a key that no theme has
export const wrongGlobal = <Global styles={(theme) => ({ body: { color: theme.palette.nope } })} />

// ThemeProvider: a whole theme, a part of one, and a function of the theme above.
export const providers = [
  <ThemeProvider theme={themes.light} />,
  <ThemeProvider theme={{ palette: { accent: '#ff0000' } }} />,
  <ValueThemeProvider theme={{ palette: { accent: '#ff0000' } }} />,
  <StylingThemeProvider theme={{ palette: { accent: '#ff0000' } }} />,
  <ThemeProvider theme={(outer) => ({ palette: { accent: outer.palette.primary } })} />,
  <ValueThemeProvider theme={(outer) => ({ palette: { accent: outer.palette.text } })} />,
  <StylingThemeProvider theme={(outer) => ({ palette: { accent: outer.palette.accent } })} />,
]
// @ts-expect-error a key that no theme has
export const wrongProvider = <ThemeProvider theme={{ palette: { nope: '#ff0000' } }} />
// @ts-expect-error a key that only one theme has, read in the function form
export const wrongOuter = <StylingThemeProvider theme={(t) => ({ onlyLight: t.onlyLight })} />

// themeClass and when: a theme of the app.
export const classes: string[] = [
  themeClass(themes.dark),
  valueThemeClass(themes.dark),
  stylingThemeClass({ palette: { accent: '#000000' } }),
]
export const keys = [when(themes.dark, 'dark'), valueWhen(themes.light), stylingWhen(themes.dark)]
// @ts-expect-error a key that no theme has
export const wrongClass = themeClass({ palette: { nope: '#000000' } })
// @ts-expect-error a key that no theme has, through the styling layer
export const wrongKey = stylingWhen({ palette: { nope: '#000000' } })
