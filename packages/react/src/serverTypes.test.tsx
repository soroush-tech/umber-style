// The type tests of the server build, read through the package name as a consumer reads it: `pnpm
// typecheck` compiles this file with the `react-server` export condition (tsconfig.server.json), where
// `useTheme` is a plain function and `readTheme` another name of it. Under vitest it runs against the
// client build, so it only checks types and calls nothing that the server build alone has.
import { expectTypeOf } from 'vitest'
import {
  createStyle,
  css,
  readTheme,
  useTheme,
  type CSSObject,
  type SerializedStyles,
  type Theme,
  type WebStyleObject,
} from '@umber-style/react'
// @ts-expect-error the server build has no context
import { ThemeContext } from '@umber-style/react'

describe('the types of the server build', () => {
  it('has useTheme and readTheme, and no ThemeContext', () => {
    const style = createStyle({ palette: { primary: '#0000ff' } })
    expectTypeOf(style.useTheme).returns.toEqualTypeOf<{ palette: { primary: string } }>()
    expectTypeOf(style.readTheme).returns.toEqualTypeOf<{ palette: { primary: string } }>()
    expectTypeOf(style).not.toHaveProperty('ThemeContext')
    expectTypeOf(useTheme).returns.not.toBeAny()
    expectTypeOf(readTheme).returns.not.toBeAny()
    expectTypeOf(ThemeContext).toBeAny()
    expectTypeOf<WebStyleObject>().not.toBeAny()
  })

  it('gives a style function the references of the theme, and useTheme the real values', () => {
    const style = createStyle({ palette: { primary: '#0000ff' }, space: [0, 4] })
    style.styled('div')(({ theme }) => {
      expectTypeOf(theme.space[1]).toEqualTypeOf<`var(--${string})`>()
      // @ts-expect-error a reference is not a number: it cannot be multiplied
      return { margin: theme.space[1] * 2 }
    })
    style.StyleSheet.create((theme) => {
      expectTypeOf(theme.palette.primary).toEqualTypeOf<`var(--${string})`>()
      return { box: { color: theme.palette.primary } }
    })
    style.keyframes((theme) => {
      expectTypeOf(theme.palette.primary).toEqualTypeOf<`var(--${string})`>()
      return { from: { color: theme.palette.primary } }
    })
    style.globalStyles((theme) => {
      expectTypeOf(theme.palette.primary).toEqualTypeOf<`var(--${string})`>()
      return { body: { color: theme.palette.primary } }
    })
    expectTypeOf(style.useTheme).returns.toEqualTypeOf<{
      palette: { primary: string }
      space: number[]
    }>()
  })

  it('has css, and the type names that apps import', () => {
    expectTypeOf(css).returns.toEqualTypeOf<SerializedStyles>()
    expectTypeOf(createStyle({}).css).returns.toEqualTypeOf<SerializedStyles>()
    expectTypeOf<CSSObject>().toEqualTypeOf<WebStyleObject>()
    expectTypeOf<Theme>().toHaveProperty('_theme')
  })
})
