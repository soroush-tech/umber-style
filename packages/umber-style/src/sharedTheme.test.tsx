// The type tests of the theme that a style function of `umber-style/react-hybrid` gets, `SharedTheme<T>`.
// `pnpm typecheck` compiles this file in the default program, the strict one and the native one, and all
// must pass.
import type { SharedLengthNumber, SharedTheme } from '@umber-style/core'
import type { NativeTheme } from '@umber-style/react-native'
import { expectTypeOf } from 'vitest'
import {
  createStyle,
  ms,
  multiply,
  px,
  rem,
  styled,
  type SharedStyled,
  type SharedStyleObject,
} from 'umber-style/react-hybrid'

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
    expectTypeOf<SharedTheme<AppTheme>['fontSizes']['wide']>().toEqualTypeOf<number>()
    expectTypeOf<SharedTheme<AppTheme>['palette']>().toEqualTypeOf<{ text: string }>()
  })

  it('maps by key: a wide string step is a number under the keys, a literal that is no length stays', () => {
    interface DesignTheme {
      space: string[]
      radii: { sm: string; round: '50%'; none: 'auto' }
      letterSpacings: { tight: string }
      sizes: Record<string, { paddingTop: number; fontSize: number }>
      palette: { text: string }
    }
    type Mapped = SharedTheme<DesignTheme>
    expectTypeOf<Mapped['space'][number]>().toEqualTypeOf<number>()
    expectTypeOf<Mapped['radii']['sm']>().toEqualTypeOf<number>()
    expectTypeOf<Mapped['radii']['none']>().toEqualTypeOf<'auto'>()
    expectTypeOf<Mapped['letterSpacings']['tight']>().toEqualTypeOf<string>()
    expectTypeOf<Mapped['sizes']['md']>().toEqualTypeOf<{ paddingTop: number; fontSize: number }>()
    expectTypeOf<Mapped['palette']>().toEqualTypeOf<{ text: string }>()
    type Keyed = SharedTheme<DesignTheme, 'space' | 'radii' | 'letterSpacings'>
    expectTypeOf<Keyed['letterSpacings']['tight']>().toEqualTypeOf<number>()
    expectTypeOf<SharedTheme<DesignTheme, 'space'>['radii']['sm']>().toEqualTypeOf<string>()
    expectTypeOf<SharedTheme<{ space: ['1px' | '2px'] }>['space']>().toEqualTypeOf<[number]>()
  })

  it('maps what px(), rem() and ms() give to a number, under any key and at any depth', () => {
    const written = {
      space: px(0, 4, 8),
      letterSpacings: { tight: px(-0.5), wide: rem(0.1) },
      motion: { duration: { fast: ms(150) }, list: ms(100, 200) },
      icon: { sizes: [px(16), px(24)] },
      title: px(24),
      palette: { text: '#000' },
      scale: (value: number) => value * 4,
    }
    type Mapped = SharedTheme<typeof written>
    expectTypeOf<Mapped['space']>().toEqualTypeOf<[number, number, number]>()
    expectTypeOf<Mapped['letterSpacings']>().toEqualTypeOf<{
      tight: SharedLengthNumber
      wide: SharedLengthNumber
    }>()
    expectTypeOf<Mapped['motion']>().toEqualTypeOf<{
      duration: { fast: number }
      list: [number, number]
    }>()
    // A px() or rem() value is a number marked as a length (#215): it is a number wherever one is taken, and
    // it is what a strict lineHeight accepts besides a bare number.
    expectTypeOf<Mapped['icon']['sizes']>().toEqualTypeOf<SharedLengthNumber[]>()
    expectTypeOf<Mapped['title']>().toEqualTypeOf<SharedLengthNumber>()
    expectTypeOf<Mapped['title']>().toExtend<number>()
    expectTypeOf<Mapped['palette']>().toEqualTypeOf<{ text: string }>()
    expectTypeOf<Mapped['scale']>().toEqualTypeOf<(value: number) => number>()
    // A key list still maps by key, and a px value under it is a number once.
    expectTypeOf<SharedTheme<typeof written, 'space'>['space']>().toEqualTypeOf<
      [number, number, number]
    >()
    const own = createStyle(written)
    const Box = own.styled(Host)(({ theme: current }) => ({
      letterSpacing: current.letterSpacings.tight,
      padding: multiply(current.space[1], 2),
      width: current.title,
    }))
    expectTypeOf(Box).toBeFunction()
  })

  it('takes the keys of lengthKeys in a style function and a function sheet', () => {
    const design = createStyle(
      {
        space: ['0px', '4px'] as string[],
        letterSpacings: { tight: '-0.5px' as string },
        palette: { text: '#000' },
      },
      { lengthKeys: ['space', 'letterSpacings'] }
    )
    const Box = design.styled(Host)(({ theme: current }) => ({
      padding: current.space[1],
      letterSpacing: current.letterSpacings.tight,
      margin: multiply(current.space[1], 2),
    }))
    expectTypeOf(Box).toBeFunction()
    const sheet = design.StyleSheet.create((current) => ({
      box: { letterSpacing: current.letterSpacings.tight },
    }))
    expectTypeOf(sheet.box).not.toBeAny()
    // The default keys: letterSpacings is not one, so the step stays a string.
    const plain = createStyle({ letterSpacings: { tight: '-0.5px' as string } })
    // @ts-expect-error a string, as the default keys leave it
    plain.styled(Host)(({ theme: current }) => ({ letterSpacing: current.letterSpacings.tight }))
  })

  it('takes the keys as an explicit type argument, with no lengthKeys option', () => {
    interface Library {
      space: string[]
      sizes: Record<string, string>
      letterSpacings: { tight: string }
    }
    const library: Library = {
      space: ['0px', '4px'],
      sizes: { md: '8px' },
      letterSpacings: { tight: '-0.5px' },
    }
    const explicit = createStyle<Library, 'space' | 'sizes'>(library)
    const Box = explicit.styled(Host)(({ theme: current }) => ({
      padding: multiply(current.space[1], 2),
      margin: current.sizes.md,
    }))
    expectTypeOf(Box).toBeFunction()
    // The scales of the keys are numbers, the rest is as it is.
    expectTypeOf<SharedTheme<Library, 'space' | 'sizes'>['space'][number]>().toEqualTypeOf<number>()
    expectTypeOf<SharedTheme<Library, 'space' | 'sizes'>['sizes']['md']>().toEqualTypeOf<number>()
    expectTypeOf<
      SharedTheme<Library, 'space' | 'sizes'>['letterSpacings']['tight']
    >().toEqualTypeOf<string>()
    // With no argument, K is its default: space and sizes are in it, letterSpacings is not.
    expectTypeOf<SharedTheme<Library>['space'][number]>().toEqualTypeOf<number>()
    expectTypeOf<SharedTheme<Library>['sizes']['md']>().toEqualTypeOf<number>()
    expectTypeOf<SharedTheme<Library>['letterSpacings']['tight']>().toEqualTypeOf<string>()
    const byDefault = createStyle<Library>(library)
    // @ts-expect-error a string, as the default keys leave it
    byDefault.styled(Host)(({ theme: current }) => ({
      letterSpacing: current.letterSpacings.tight,
    }))
  })

  it('types a configured default styled with the keys it was configured with', () => {
    interface Library {
      space: string[]
      letterSpacings: { tight: string }
    }
    const configured = styled as unknown as SharedStyled<Library, 'space' | 'letterSpacings'>
    const Box = configured(Host)(({ theme: current }) => ({
      letterSpacing: current.letterSpacings.tight,
      padding: current.space[1],
    }))
    expectTypeOf(Box).toBeFunction()
    expectTypeOf<SharedStyled<Library>>().not.toEqualTypeOf<
      SharedStyled<Library, 'space' | 'letterSpacings'>
    >()
  })

  it('takes a length token in a key that takes only a number, in a style function', () => {
    const Box = own.styled(Host)(({ theme: current }) => ({
      borderWidth: current.borderWidths.thin,
      fontSize: current.fontSizes.body,
      padding: current.space[1],
      color: current.palette.text,
    }))
    expectTypeOf(Box).toBeFunction()
    // A token typed as a wide string under a length key is a number too, by key.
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
