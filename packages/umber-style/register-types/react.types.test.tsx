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
  type Interpolation,
} from '@umber-style/react'
import { dark, light, type Expected } from '#case'
import type { IsExpected, IsExpectedRefs } from './check'

// Every API of the default style of the React binding reads the theme of the case.

export const Box = styled('div')(({ theme }) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  expectTypeOf(theme.palette.primary).toBeString()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { color: theme.palette.primary }
})

export function Reader() {
  const theme = useTheme()
  expectTypeOf<IsExpected<typeof theme>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return theme.palette.primary
}

export const sheet = StyleSheet.create((theme) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { box: { color: theme.palette.primary } }
})

export function useSheet() {
  return useStyle(sheet)
}

function Card(props: { theme: Expected; title: string }) {
  return props.theme.palette.primary + props.title
}
export const ThemedCard = withTheme(Card)
expectTypeOf<ComponentProps<typeof ThemedCard>>().toEqualTypeOf<{ title: string }>()

function WrongCard(props: { theme: { unrelated: string } }) {
  return props.theme.unrelated
}
// @ts-expect-error a component whose `theme` is not the theme of the app
withTheme(WrongCard)

export const text: Interpolation = ({ theme }) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  return { color: theme.palette.primary }
}

export const globals = globalStyles((theme) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { body: { color: theme.palette.primary } }
})

export const spin = keyframes((theme) => {
  expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
  // @ts-expect-error a key that only one theme has, or none
  expectTypeOf(theme.onlyDark).toBeString()
  return { from: { color: theme.palette.primary }, to: { color: theme.palette.primary } }
})

export const App = () => (
  <ThemeProvider theme={light}>
    <Global
      styles={(theme) => {
        expectTypeOf<IsExpectedRefs<typeof theme>>().toEqualTypeOf<true>()
        return { body: { color: theme.palette.primary } }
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
describe('the registered theme in every API of React', () => {
  it('gives the APIs of this file their types', () => {
    expectTypeOf(spin).toBeString()
    expectTypeOf(sheet).not.toBeAny()
  })
})
