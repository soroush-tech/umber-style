// The type tests of the theme that a style function of `umber-style/react-hybrid` gets, `SharedTheme<T>`.
// `pnpm typecheck` compiles this file in the default program, the strict one and the native one, and all
// must pass.
import type { SharedTheme } from '@umber-style/core'
import type { NativeTheme } from '@umber-style/react-native'
import { expectTypeOf } from 'vitest'
import { createStyle, type SharedStyleObject } from 'umber-style/react-hybrid'

const theme = {
  space: ['0px' as const, '4px' as const, '8px' as const],
  borderWidths: { thin: '1px' as const },
  fontSizes: { body: '16px' as const, wide: '50%' as string },
  palette: { text: '#000' },
}
type AppTheme = typeof theme

const own = createStyle(theme)
const Host = (props: { id?: string }) => <i id={props.id} />

describe('the theme of a style function written for web and mobile', () => {
  it('is the theme as React Native holds it, with the length tokens as numbers', () => {
    expectTypeOf<SharedTheme<AppTheme>>().toEqualTypeOf<NativeTheme<AppTheme>>()
    expectTypeOf<SharedTheme<AppTheme>['borderWidths']['thin']>().toEqualTypeOf<number>()
    expectTypeOf<SharedTheme<AppTheme>['fontSizes']['wide']>().toEqualTypeOf<string | number>()
    expectTypeOf<SharedTheme<AppTheme>['palette']>().toEqualTypeOf<{ text: string }>()
  })

  it('takes a length token in a key that takes only a number, in a style function', () => {
    const Box = own.styled(Host)(({ theme: current }) => ({
      borderWidth: current.borderWidths.thin,
      fontSize: current.fontSizes.body,
      padding: current.space[1],
      color: current.palette.text,
    }))
    expectTypeOf(Box).toBeFunction()
    // @ts-expect-error a token typed as a wide string may be '50%': the number-only key rejects it
    own.styled(Host)(({ theme: current }) => ({ fontSize: current.fontSizes.wide }))
  })

  it('takes a length token in a key that takes only a number, in a function sheet', () => {
    const sheet = own.StyleSheet.create((current) => ({
      box: { borderWidth: current.borderWidths.thin, fontSize: current.fontSizes.body },
    }))
    expectTypeOf(sheet.box).not.toBeAny()
  })

  it('keeps the keyword values of a function sheet from widening', () => {
    const sheet = own.StyleSheet.create(() => ({
      row: { flexDirection: 'row', alignItems: 'center' },
    }))
    expectTypeOf(sheet.row).not.toBeAny()
    const themed = own.StyleSheet.create((current) => ({
      row: { flexDirection: 'row', alignItems: 'center', borderWidth: current.borderWidths.thin },
    }))
    expectTypeOf(themed.row).not.toBeAny()
    const part: SharedStyleObject = { flexDirection: 'row' }
    expectTypeOf(part).not.toBeAny()
  })

  it('takes an annotation of the shared theme, and not one of the raw theme', () => {
    const Shared = own.styled(Host)(({ theme: current }: { theme: SharedTheme<AppTheme> }) => ({
      borderWidth: current.borderWidths.thin,
    }))
    expectTypeOf(Shared).toBeFunction()
    // @ts-expect-error the theme of the style has numbers where the raw one has '1px'
    own.styled(Host)(({ theme: current }: { theme: AppTheme }) => ({ margin: current.space[0] }))
  })

  it('compiles arithmetic on a token, as React Native does', () => {
    const Box = own.styled(Host)(({ theme: current }) => ({ padding: current.space[1] * 2 }))
    expectTypeOf(Box).toBeFunction()
  })

  it('leaves useTheme with the raw theme', () => {
    expectTypeOf<ReturnType<typeof own.useTheme>>().toEqualTypeOf<AppTheme>()
  })
})
