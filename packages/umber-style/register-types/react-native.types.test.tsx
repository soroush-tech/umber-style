import { describe, expectTypeOf, it } from 'vitest'
import type { ComponentProps } from 'react'
import {
  Global,
  globalStyles,
  keyframes,
  StyleSheet,
  styled,
  ThemeProvider,
  useStyle,
  useTheme,
  withTheme,
  type NativeStyleObject,
  type NativeTheme,
} from '@umber-style/react-native'
import { dark, light, type Expected } from '#case'
import type { IsExpected, Same } from './check'

// Every API of the default style of the React Native binding reads the theme of the case. A component
// reads it as React Native holds it, `NativeTheme`; a function that is given the theme before that
// (`ThemeProvider`) reads the theme itself.
type IsNative<T> = IsExpected<T extends NativeTheme<infer U> ? U : never>

// A stand-in for a host component of the platform, which this package has no types of.
function View(_props: { style?: NativeStyleObject }) {
  return null
}

export const Box = styled(View)(({ theme }) => {
  expectTypeOf(theme.palette.primary).toBeString()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { backgroundColor: theme.palette.primary }
})

export function Reader() {
  const theme = useTheme()
  expectTypeOf<Same<typeof theme, NativeTheme<Expected>>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return theme.palette.primary
}

export const sheet = StyleSheet.create((theme) => {
  expectTypeOf<Same<typeof theme, NativeTheme<Expected>>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { box: { backgroundColor: theme.palette.primary } }
})

export function useSheet() {
  return useStyle(sheet)
}

function Card(props: { theme: NativeTheme<Expected>; title: string }) {
  return props.theme.palette.primary + props.title
}
export const ThemedCard = withTheme(Card)
expectTypeOf<ComponentProps<typeof ThemedCard>>().toEqualTypeOf<{ title: string }>()

function WrongCard(props: { theme: { unrelated: string } }) {
  return props.theme.unrelated
}
// @ts-expect-error a component whose `theme` is not the theme of the app
withTheme(WrongCard)

export const globals = globalStyles((theme) => {
  expectTypeOf<IsNative<NativeTheme<typeof theme>>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return {}
})

export const spin = keyframes((theme) => {
  expectTypeOf<IsNative<NativeTheme<typeof theme>>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { from: { opacity: 0 }, to: { opacity: 1 } }
})

export const App = () => (
  <ThemeProvider theme={light}>
    <Global
      styles={(theme) => {
        expectTypeOf<IsNative<NativeTheme<typeof theme>>>().toEqualTypeOf<true>()
        return {}
      }}
    />
    <ThemeProvider theme={{ palette: { primary: '#ff0000' } }}>
      <ThemeProvider
        theme={(outer) => {
          expectTypeOf<IsExpected<typeof outer>>().toEqualTypeOf<true>()
          return { palette: { primary: outer.palette.primary } }
        }}
      />
    </ThemeProvider>
    <ThemeProvider theme={dark} />
    {/* @ts-expect-error a key that no theme has */}
    <ThemeProvider theme={{ unrelated: 1 }} />
  </ThemeProvider>
)

// The checks above run when the compiler reads this file (tsconfig.*.json here); vitest does not run it.
describe('the registered theme in every API of React Native', () => {
  it('gives the APIs of this file their types', () => {
    expectTypeOf(spin).toBeString()
    expectTypeOf(sheet).not.toBeAny()
  })
})
