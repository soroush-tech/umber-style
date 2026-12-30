// The type tests of the theme that a style function of `@umber-style/react-hybrid` gets, `SharedTheme<T>`.
// `pnpm typecheck` compiles this file in the default program, the strict one and the native one, and all
// must pass.
import type { SharedDeg, SharedEm, SharedLengthNumber, SharedTheme } from '@umber-style/core'
import type { NativeTheme } from '@umber-style/react-native'
import type { ComponentClass, ElementType, JSX, ReactElement, ReactNode } from 'react'
import { expectTypeOf } from 'vitest'
import {
  createStyle,
  deg,
  em,
  ms,
  multiply,
  px,
  rem,
  s,
  styled,
  turn,
  type SharedStyleBase,
  type SharedStyled,
  type SharedStyleSheet,
  type GlobalStyles,
  type SharedStyleObject,
} from '@umber-style/react-hybrid'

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

  it('maps what s() gives to a number of milliseconds and what turn() gives to degrees, under any key', () => {
    const written = {
      motion: { duration: { slow: s(0.4), steps: s(0.1, 0.2) } },
      angles: { quarter: turn(0.25), right: deg(90), list: [turn(0.5), deg(10)] },
      fontSizes: { tilt: turn(0.05) },
    }
    type Mapped = SharedTheme<typeof written>
    expectTypeOf<Mapped['motion']>().toEqualTypeOf<{
      duration: { slow: number; steps: [number, number] }
    }>()
    expectTypeOf<Mapped['angles']['quarter']>().toEqualTypeOf<SharedDeg>()
    expectTypeOf<Mapped['angles']['right']>().toEqualTypeOf<SharedDeg>()
    expectTypeOf<Mapped['angles']['list']>().toEqualTypeOf<SharedDeg[]>()
    expectTypeOf<Mapped['fontSizes']['tilt']>().toEqualTypeOf<SharedDeg>()
    const own = createStyle(written)
    const Box = own.styled(Host)(({ theme: current }) => ({
      transform: `rotate(${current.angles.quarter})`,
      transitionDuration: current.motion.duration.slow,
    }))
    expectTypeOf(Box).toBeFunction()
  })

  it('keeps what em() gives as it is, under any key, so arithmetic on it is an error', () => {
    const written = {
      letterSpacings: { tight: em(-0.05) },
      fontSizes: { title: em(1.2) },
      scale: [em(1), em(2)],
    }
    type Mapped = SharedTheme<typeof written>
    expectTypeOf<Mapped['letterSpacings']['tight']>().toEqualTypeOf<SharedEm>()
    expectTypeOf<Mapped['fontSizes']['title']>().toEqualTypeOf<SharedEm>()
    expectTypeOf<Mapped['scale']>().toEqualTypeOf<SharedEm[]>()
    const own = createStyle(written)
    const Box = own.styled(Host)(({ theme: current }) => ({
      letterSpacing: current.letterSpacings.tight,
      fontSize: current.fontSizes.title,
      padding: multiply(current.scale[0], 2),
      // @ts-expect-error an em token is text: the helpers compute it
      margin: current.letterSpacings.tight * 2,
    }))
    expectTypeOf(Box).toBeFunction()
  })

  it('maps em text of a theme to SharedEm, as em() gives it, under any key and at any depth (#291)', () => {
    interface EmTheme {
      letterSpacings: { em: `${number}em`; px: `${number}px`; either: `${number}em` | '2px' }
      deep: { list: { title: '-0.05em' }[] }
      space: [`${number}em`, '4px']
      name: string
    }
    type Mapped = SharedTheme<EmTheme>
    expectTypeOf<Mapped['letterSpacings']['em']>().toEqualTypeOf<SharedEm>()
    expectTypeOf<Mapped['letterSpacings']['either']>().toEqualTypeOf<
      SharedEm | SharedLengthNumber
    >()
    expectTypeOf<Mapped['deep']['list'][number]['title']>().toEqualTypeOf<SharedEm>()
    expectTypeOf<Mapped['space']>().toEqualTypeOf<[SharedEm, number]>()
    expectTypeOf<Mapped['name']>().toEqualTypeOf<string>()
    const literal = { letterSpacings: { tight: '-0.05em' as const } }
    expectTypeOf<SharedTheme<typeof literal>['letterSpacings']['tight']>().toEqualTypeOf<SharedEm>()

    const takes = (current: Mapped): SharedStyleObject[] => [
      { letterSpacing: current.letterSpacings.em },
      { letterSpacing: current.letterSpacings.either },
      { lineHeight: current.letterSpacings.em, fontSize: current.letterSpacings.em },
      { width: current.space[0], padding: current.deep.list[0].title },
    ]
    expectTypeOf(takes).toBeFunction()
    // @ts-expect-error a plain string is no length
    const refused: SharedStyleObject = { letterSpacing: '' as Mapped['name'] }
    expectTypeOf(refused).not.toBeAny()
  })

  it('keeps constructors, classes, components and React values as they are (#294)', () => {
    class Model {
      static unit = 'px'
      size = 1
    }
    interface Library {
      components: {
        Breadcrumbs: {
          defaultProps: {
            constructs: new () => object
            abstracts: abstract new (size: number) => Model
            model: typeof Model
            classComponent: ComponentClass<{ id: string }>
            as: ElementType
            separator: ReactNode
            icon: ReactElement
            label: ReactElement<{ id: string }>
            jsx: JSX.Element
          }
        }
      }
      space: typeof Model
    }
    type Props = Library['components']['Breadcrumbs']['defaultProps']
    type Mapped = SharedTheme<Library>
    type MappedProps = Mapped['components']['Breadcrumbs']['defaultProps']
    expectTypeOf<MappedProps['constructs']>().toEqualTypeOf<Props['constructs']>()
    expectTypeOf<MappedProps['abstracts']>().toEqualTypeOf<Props['abstracts']>()
    expectTypeOf<MappedProps['model']>().toEqualTypeOf<typeof Model>()
    expectTypeOf<MappedProps['classComponent']>().toEqualTypeOf<Props['classComponent']>()
    expectTypeOf<MappedProps['as']>().toEqualTypeOf<ElementType>()
    expectTypeOf<MappedProps['separator']>().toEqualTypeOf<ReactNode>()
    expectTypeOf<MappedProps['icon']>().toEqualTypeOf<ReactElement>()
    expectTypeOf<MappedProps['label']>().toEqualTypeOf<Props['label']>()
    expectTypeOf<MappedProps['jsx']>().toEqualTypeOf<JSX.Element>()
    // Under a length key too.
    expectTypeOf<Mapped['space']>().toEqualTypeOf<typeof Model>()
    // Nothing else here is mapped, so the theme of a style function is a theme again.
    expectTypeOf<Mapped>().toExtend<Library>()
    const back = (current: Mapped): Library => current
    expectTypeOf(back).toBeFunction()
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

describe('keyframes, globalStyles and Global get the theme as a style function does (#253)', () => {
  interface DesignTheme {
    space: string[]
    radii: { sm: string }
    letterSpacings: { tight: string }
    palette: { text: string }
  }
  const design: DesignTheme = {
    space: ['0px', '4px', '8px'],
    radii: { sm: '4px' },
    letterSpacings: { tight: '-0.5px' },
    palette: { text: '#000' },
  }
  type Keys = 'space' | 'radii' | 'letterSpacings'

  it('gives keyframes and Global the numbers of the default length keys', () => {
    const style = createStyle(design)
    const fade = style.keyframes((current) => ({ to: { width: current.space[2] } }))
    expectTypeOf(fade).toEqualTypeOf<string>()
    style.keyframes((current) => {
      expectTypeOf(current.space[2]).toEqualTypeOf<number>()
      // letterSpacings is no default length key: it is still a string
      expectTypeOf(current.letterSpacings.tight).toEqualTypeOf<string>()
      return { to: { opacity: 1 } }
    })
    const base = style.globalStyles((current) => ({ body: { margin: current.space[1] } }))
    expectTypeOf(base).toEqualTypeOf<GlobalStyles<SharedTheme<DesignTheme>>>()
    expectTypeOf<Parameters<typeof style.Global>[0]['styles']>().not.toBeAny()
  })

  it('gives them the numbers of an explicit K', () => {
    const style = createStyle<DesignTheme, Keys>(design)
    style.keyframes((current) => {
      expectTypeOf(current.letterSpacings.tight).toEqualTypeOf<number>()
      return { to: { opacity: 1 } }
    })
    const base = style.globalStyles((current) => ({ body: { margin: current.space[1] } }))
    expectTypeOf(base).toEqualTypeOf<GlobalStyles<SharedTheme<DesignTheme, Keys>>>()
  })

  it('assigns the four to the design system types with no cast', () => {
    const plain = createStyle(design)
    const keyframesOfPlain: SharedStyleBase<SharedTheme<DesignTheme>>['keyframes'] = plain.keyframes
    const styledOfPlain: SharedStyled<SharedTheme<DesignTheme>> = plain.styled
    const sheetOfPlain: SharedStyleSheet<SharedTheme<DesignTheme>> = plain.StyleSheet
    const globalOfPlain: SharedStyleBase<SharedTheme<DesignTheme>>['Global'] = plain.Global
    const keyed = createStyle<DesignTheme, Keys>(design)
    const keyframesOfKeyed: SharedStyleBase<SharedTheme<DesignTheme, Keys>>['keyframes'] =
      keyed.keyframes
    const styledOfKeyed: SharedStyled<SharedTheme<DesignTheme, Keys>> = keyed.styled
    const sheetOfKeyed: SharedStyleSheet<SharedTheme<DesignTheme, Keys>> = keyed.StyleSheet
    const globalOfKeyed: SharedStyleBase<SharedTheme<DesignTheme, Keys>>['Global'] = keyed.Global
    expectTypeOf(keyframesOfPlain).toBeFunction()
    expectTypeOf(styledOfPlain).toBeFunction()
    expectTypeOf(sheetOfPlain).not.toBeAny()
    expectTypeOf(globalOfPlain).toBeFunction()
    expectTypeOf(keyframesOfKeyed).toBeFunction()
    expectTypeOf(styledOfKeyed).toBeFunction()
    expectTypeOf(sheetOfKeyed).not.toBeAny()
    expectTypeOf(globalOfKeyed).toBeFunction()
  })

  it('keeps the real theme for useTheme', () => {
    expectTypeOf<
      ReturnType<ReturnType<typeof createStyle<DesignTheme, Keys>>['useTheme']>
    >().toEqualTypeOf<DesignTheme>()
  })

  it('assigns a theme whose lengths under other keys are px() values with no K and no cast', () => {
    const written = {
      space: px(0, 4, 8),
      letterSpacings: { tight: px(-0.5) },
      icon: { sm: px(16) },
      palette: { text: '#000' },
    }
    type WrittenTheme = typeof written
    const style = createStyle(written)
    const styledOfStyle: SharedStyled<WrittenTheme> = style.styled
    const sheetOfStyle: SharedStyleSheet<WrittenTheme> = style.StyleSheet
    const keyframesOfStyle: SharedStyleBase<WrittenTheme>['keyframes'] = style.keyframes
    const globalOfStyle: SharedStyleBase<WrittenTheme>['Global'] = style.Global
    style.keyframes((current) => {
      expectTypeOf(current.letterSpacings.tight + current.icon.sm).toEqualTypeOf<number>()
      return { to: { opacity: 1 } }
    })
    expectTypeOf(styledOfStyle).toBeFunction()
    expectTypeOf(sheetOfStyle).not.toBeAny()
    expectTypeOf(keyframesOfStyle).toBeFunction()
    expectTypeOf(globalOfStyle).toBeFunction()
  })
})
