// The type tests of `@umber-style/react-hybrid` and `@umber-style/react` under the `react-server` export
// condition: `pnpm typecheck` compiles this file with it (tsconfig.server.json). The server build has
// `useTheme`, a plain function there, and `readTheme`, another name of it. Under vitest it runs against
// the client build, so it only checks types.
import { readTheme as readServerTheme, useTheme as useServerTheme } from '@umber-style/react'
import { expectTypeOf } from 'vitest'
import {
  createStyle,
  readTheme,
  styled,
  useStyleValue,
  useTheme,
  type SharedServerStyle,
  type SharedUseStyleValue,
  type WebStyleObject,
} from '@umber-style/react-hybrid'
import {
  CacheProvider,
  ThemeScope,
  useMediaQuery,
  useSelectTheme,
  useSwitchTheme,
  useThemeClass,
  // @ts-expect-error the server build has no ThemeContext: a context object is not a client reference
  ThemeContext,
} from '@umber-style/react-hybrid'

describe('the types of the server build', () => {
  it('has useTheme, and readTheme with it', () => {
    expectTypeOf(useTheme).toBeFunction()
    expectTypeOf(useTheme).returns.not.toBeAny()
    expectTypeOf(useServerTheme).toBeFunction()
    expectTypeOf(readTheme).toBeFunction()
    expectTypeOf(readServerTheme).toBeFunction()
    expectTypeOf(readTheme).returns.not.toBeAny()
    const style = createStyle({ palette: { primary: '#0000ff' } })
    expectTypeOf(style).toEqualTypeOf<SharedServerStyle<{ palette: { primary: string } }>>()
    expectTypeOf(style.useTheme).returns.toEqualTypeOf<{ palette: { primary: string } }>()
    expectTypeOf(style.readTheme).returns.toEqualTypeOf<{ palette: { primary: string } }>()
    expectTypeOf(style).not.toHaveProperty('ThemeContext')
    expectTypeOf(style).not.toHaveProperty('ThemeScope')
    expectTypeOf(style).not.toHaveProperty('useThemeClass')
    expectTypeOf(ThemeContext).toBeAny()
  })

  it('has the six client references: ThemeScope, useThemeClass, CacheProvider, useMediaQuery, useSwitchTheme and useSelectTheme', () => {
    expectTypeOf(useSelectTheme).toBeFunction()
    expectTypeOf(ThemeScope).toBeFunction()
    expectTypeOf(useThemeClass).returns.toEqualTypeOf<string | undefined>()
    expectTypeOf(CacheProvider).toBeFunction()
    expectTypeOf(useMediaQuery).returns.toEqualTypeOf<boolean>()
    expectTypeOf(useSwitchTheme).toBeFunction()
  })

  it('has styled and the style object types', () => {
    expectTypeOf(styled).toBeFunction()
    expectTypeOf<WebStyleObject>().not.toBeAny()
  })

  it('declares no name that the server build lacks', () => {
    expectTypeOf<
      Exclude<keyof typeof import('./shared.server'), keyof typeof import('./index.server')>
    >().toEqualTypeOf<never>()
  })

  it('has useStyleValue in the common form: a fixed value whose setter warns, typed as on the client', () => {
    expectTypeOf(useStyleValue).toEqualTypeOf<SharedUseStyleValue>()
    expectTypeOf(createStyle({}).useStyleValue).toEqualTypeOf<SharedUseStyleValue>()
  })
})
