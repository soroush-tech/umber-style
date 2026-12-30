// The type tests of `@umber-style/react-hybrid`: `pnpm typecheck` compiles this file twice, with and without the
// `react-native` export condition (tsconfig.json and tsconfig.native.json), and both must pass.
import { render } from '@testing-library/react'
import type {
  SharedDeg,
  SharedEm,
  SharedLengthNumber,
  SharedMs,
  SharedPx,
  SharedS,
  SharedStyleValue,
  SharedTurn,
  WebProperties,
  WebStyleObject,
} from '@umber-style/core'
import type { NativeStyleObject } from '@umber-style/react-native'
import type { MotionOptions } from '@umber-style/react-hybrid'
import type { AnimatedDriver, configure as nativeConfigure } from '@umber-style/react-native'
import type { ComponentProps, ReactNode } from 'react'
import { expectTypeOf } from 'vitest'
import {
  add,
  apply,
  asIs,
  at,
  createCache,
  createStyle,
  defineTheme,
  deg,
  Direction,
  divide,
  em,
  fallback,
  Global,
  globalStyles,
  keyframes,
  multiply,
  ms,
  negate,
  px,
  rem,
  s,
  StyleSheet,
  styled,
  subtract,
  turn,
  useSelectTheme,
  useStyle,
  val,
  variable,
  type DefinedTheme,
  type DirectionProps,
  type GlobalStyles,
  type SharedAnyStyleInput,
  type SharedEntry,
  type SharedStyled,
  type SharedStyleFunction,
  type SharedStyleObject,
  type Theme,
  type ThemeModes,
  type UmberCache,
  type UmberCacheOptions,
  type WebNested,
  type WebStyleObject as SharedWebStyle,
} from '@umber-style/react-hybrid'

interface HostProps {
  id?: string
  children?: ReactNode
}
const Host = ({ id, children }: HostProps) => <i id={id}>{children}</i>

describe('what a style written for web and mobile accepts', () => {
  it('accepts the keys and values that both platforms have', () => {
    const Box = styled(Host)({
      padding: 8,
      margin: '50%',
      width: 'auto',
      display: 'flex',
      opacity: 0.5,
      backgroundColor: '#ffffff',
      borderRadius: 4,
      flexDirection: 'row',
    })
    const { container } = render(<Box id="plain" />)
    expect(container.querySelector('#plain')).not.toBeNull()
  })

  it('accepts a web part and a native part, each with the keys of its own platform', () => {
    const Box = styled(Host)({
      padding: 8,
      web: {
        '&:hover': { opacity: 0.8 },
        '@media (min-width: 40em)': { padding: 16 },
        display: 'grid',
      },
      native: {
        elevation: 2,
        shadowOffset: { width: 1, height: 2 },
        transform: [{ rotate: '45deg' }],
      },
    })
    const { container } = render(<Box id="parts" />)
    expect(container.querySelector('#parts')).not.toBeNull()
  })

  it('accepts display: -webkit-box inside the web part', () => {
    const Box = styled(Host)({
      web: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' },
    })
    const { container } = render(<Box id="clamp" />)
    expect(container.querySelector('#clamp')).not.toBeNull()
  })

  it('does not accept a key of one platform at the top level', () => {
    const rejected = [
      styled(Host)({
        // @ts-expect-error a nested selector is web only: put it in `web`
        '&:hover': { opacity: 0.8 },
      }),
      styled(Host)({
        // @ts-expect-error `elevation` is native only: put it in `native`
        elevation: 2,
      }),
      styled(Host)({
        // @ts-expect-error `float` is web only: put it in `web`
        float: 'left',
      }),
      styled(Host)({
        // @ts-expect-error `label` is web only
        label: 'box',
      }),
      styled(Host)({
        // @ts-expect-error a misspelt property
        backgroudColor: 'red',
      }),
    ]
    expectTypeOf(rejected).items.toBeFunction()
  })

  it('does not accept a value that one platform lacks', () => {
    const rejected = [
      styled(Host)({
        // @ts-expect-error `grid` is web only
        display: 'grid',
      }),
      styled(Host)({
        // @ts-expect-error a keyword that React Native lacks: it takes 'flex', 'none' and 'contents'
        display: 'inline-block',
      }),
      styled(Host)({
        // @ts-expect-error `-webkit-box` is web only: React Native has no line clamping through display
        display: '-webkit-box',
      }),
    ]
    expectTypeOf(rejected).items.toBeFunction()
  })

  it('takes a length as a number or a percentage, and auto where both platforms take it', () => {
    const own = createStyle({ space: [0, 4, 8] })
    const accepted = [
      styled(Host)({ padding: 8, margin: '50%', width: 'auto', height: 120, gap: '10%' }),
      styled(Host)({ top: null, maxWidth: null, marginLeft: -4, flexBasis: 'auto' }),
      own.styled(Host)(({ theme }) => ({ padding: theme.space[1], marginTop: theme.space[2] })),
    ]
    expectTypeOf(accepted).items.toBeFunction()
    expectTypeOf<SharedStyleObject['padding']>().toEqualTypeOf<
      | number
      | `${number}%`
      | SharedPx
      | `${number}rem`
      | SharedEm
      | null
      | SharedStyleValue
      | undefined
    >()
    expectTypeOf<SharedStyleObject['width']>().toEqualTypeOf<
      | number
      | `${number}%`
      | SharedPx
      | `${number}rem`
      | SharedEm
      | 'auto'
      | null
      | SharedStyleValue
      | undefined
    >()
  })

  it('takes a length in rem as text, from rem() and from the arithmetic helpers', () => {
    const accepted = [
      styled(Host)({ width: '14rem', padding: rem(1.5), marginLeft: negate('1rem') }),
      styled(Host)({
        width: multiply('14rem', 2),
        height: divide('8rem', 2),
        gap: add('1rem', '2rem'),
      }),
      styled(Host)({ top: subtract('3rem', '1rem'), flexBasis: rem(10) }),
    ]
    expectTypeOf(accepted).items.toBeFunction()
    expectTypeOf(rem(2)).toEqualTypeOf<`${number}rem`>()
  })

  it('takes a length from px(), as text on the web and a number on React Native, and one value or several', () => {
    const own = createStyle({ space: px(0, 4, 8) })
    const accepted = [
      styled(Host)({ padding: px(8), margin: px(-4), width: rem(1), gap: px(0.5) }),
      own.styled(Host)(({ theme: current }) => ({ padding: current.space[1], gap: px(2) })),
    ]
    expectTypeOf(accepted).items.toBeFunction()
    expectTypeOf(px(4)).toEqualTypeOf<SharedPx>()
    expectTypeOf(px(0, 4)).toEqualTypeOf<[SharedPx, SharedPx]>()
    expectTypeOf(rem(1, 2, 3)).toEqualTypeOf<[`${number}rem`, `${number}rem`, `${number}rem`]>()
    expectTypeOf(ms(200)).toEqualTypeOf<SharedMs>()
    expectTypeOf(ms(100, 200)).toEqualTypeOf<[SharedMs, SharedMs]>()
    expectTypeOf(s(0.2)).toEqualTypeOf<SharedS>()
    expectTypeOf(s(0.1, 0.2)).toEqualTypeOf<[SharedS, SharedS]>()
    expectTypeOf(deg(45)).toEqualTypeOf<SharedDeg>()
    expectTypeOf(turn(0.25)).toEqualTypeOf<SharedTurn>()
    expectTypeOf(turn(0.25, 0.5)).toEqualTypeOf<[SharedTurn, SharedTurn]>()
    expectTypeOf(deg(...([] as number[]))).toEqualTypeOf<SharedDeg | SharedDeg[]>()
    // Each unit has its own mark: a duration in seconds is not one in ms, an angle in turns is not one in degrees.
    expectTypeOf<SharedS>().not.toEqualTypeOf<SharedMs>()
    expectTypeOf<SharedTurn>().not.toEqualTypeOf<SharedDeg>()
    expectTypeOf(px(...([] as number[]))).toEqualTypeOf<SharedPx | SharedPx[]>()
    // @ts-expect-error a px written by hand is not what px() makes
    styled(Host)({ padding: '10px' })
    // @ts-expect-error a duration is not a length
    styled(Host)({ padding: ms(200) })
  })

  it('does not take a length that React Native cannot draw, or auto on a key that has none', () => {
    const rejected = [
      // @ts-expect-error a length with a unit: write the number
      styled(Host)({ padding: '10px' }),
      // @ts-expect-error a shorthand of two lengths
      styled(Host)({ padding: '4px 8px' }),
      // @ts-expect-error `em` has no equivalent
      styled(Host)({ margin: '1em' }),
      // @ts-expect-error a keyword of the web
      styled(Host)({ width: 'max-content' }),
      // @ts-expect-error a calculation of the web
      styled(Host)({ height: `calc(100% - ${8}px)` }),
      // @ts-expect-error a viewport unit
      styled(Host)({ width: '10vw' }),
      // @ts-expect-error a reference to a custom property
      styled(Host)({ gap: 'var(--x)' }),
      // @ts-expect-error a length in px is not a rem: write the number
      styled(Host)({ width: '10px' }),
      // @ts-expect-error a length in em is not a rem
      styled(Host)({ width: '1em' }),
      // @ts-expect-error a calculation in rem is not a rem
      styled(Host)({ width: 'calc(1rem + 2px)' }),
      // @ts-expect-error padding has no `auto`
      styled(Host)({ padding: 'auto' }),
      // @ts-expect-error a radius has no `auto`
      styled(Host)({ borderRadius: 'auto' }),
    ]
    expectTypeOf(rejected).items.toBeFunction()
  })

  it('takes a lineHeight from px() or in rem, a bare number only inside web, as a factor', () => {
    const own = createStyle({ lineHeights: { body: px(20) } })
    const accepted = [
      styled(Host)({ lineHeight: px(20) }),
      styled(Host)({ lineHeight: rem(1.25) }),
      styled(Host)({ lineHeight: '1.25rem' }),
      own.styled(Host)(({ theme }) => ({ lineHeight: theme.lineHeights.body })),
      styled(Host)({ web: { lineHeight: 1.5 } }),
    ]
    expectTypeOf(accepted).items.toBeFunction()
    expectTypeOf<SharedStyleObject['lineHeight']>().toEqualTypeOf<
      SharedPx | `${number}rem` | SharedEm | SharedLengthNumber | SharedStyleValue | undefined
    >()
    // @ts-expect-error a number is a factor on the web and points on React Native: write px(20) or rem(1.25)
    styled(Host)({ lineHeight: 20 })
    // @ts-expect-error a text with a unit that px() did not write
    styled(Host)({ lineHeight: '20px' })
  })

  it('takes a number weight in fontWeight, as a theme types its weights', () => {
    const own = createStyle({ fontWeights: { bold: 700 as number } })
    const Box = own.styled(Host)(({ theme }) => ({ fontWeight: theme.fontWeights.bold }))
    styled(Host)({ fontWeight: 450 })
    styled(Host)({ fontWeight: 'bold' })
    expectTypeOf(Box).toBeFunction()
    // @ts-expect-error a word that is not a weight
    styled(Host)({ fontWeight: 'heavier' })
  })

  it('does not accept a key of the other platform inside a part', () => {
    const rejected = [
      styled(Host)({
        web: {
          // @ts-expect-error `elevation` is native only
          elevation: 2,
        },
      }),
      styled(Host)({
        native: {
          // @ts-expect-error a nested selector is web only
          '&:hover': { opacity: 0.8 },
        },
      }),
      styled(Host)({
        native: {
          // @ts-expect-error `float` is web only
          float: 'left',
        },
      }),
      styled(Host)({
        native: {
          // @ts-expect-error `grid` is web only
          display: 'grid',
        },
      }),
    ]
    expectTypeOf(rejected).items.toBeFunction()
  })

  it('does not take the names of the parts from a property of either platform', () => {
    expectTypeOf<
      Extract<'web' | 'native', keyof WebProperties | keyof NativeStyleObject>
    >().toBeNever()
  })

  it('takes a style function that returns a shared style, and the props', () => {
    const Box = styled(Host)<{ isWide?: boolean }>(({ isWide }) => ({
      padding: isWide ? 16 : 8,
      web: { '&:hover': { opacity: 0.8 } },
    }))
    expectTypeOf<Parameters<typeof Box>[0]['isWide']>().toEqualTypeOf<boolean | undefined>()
  })

  it('infers the props from the annotation of a style function, with theme left out', () => {
    const own = createStyle({ palette: { a: '#0000ff', b: '#ff0000' } })
    const Box = own.styled(Host)(
      ({
        theme,
        tone = 'a',
      }: {
        theme: { palette: { a: string; b: string } }
        tone?: 'a' | 'b'
      }) => ({ borderColor: theme.palette[tone] })
    )
    type Props = Parameters<typeof Box>[0]
    expectTypeOf<Props['tone']>().toEqualTypeOf<'a' | 'b' | undefined>()
    expectTypeOf<Props>().not.toHaveProperty('theme')
    expectTypeOf(<Box tone="b" />).not.toBeAny()
    // @ts-expect-error a prop of the component's own takes its values only
    expectTypeOf(<Box tone="c" />).not.toBeAny()
    // @ts-expect-error the theme of the style has no `space`
    own.styled(Host)(({ theme }: { theme: { space: number[] } }) => ({ padding: theme.space[0] }))
  })

  it('types sheets, useStyle, the style prop and apply', () => {
    const sheet = StyleSheet.create({
      container: { padding: 8, native: { elevation: 1 } },
      active: { opacity: 1 },
    })
    // @ts-expect-error a misspelt property in a sheet
    StyleSheet.create({ box: { backgroudColor: 'red' } })
    // @ts-expect-error `display: grid` in a sheet
    StyleSheet.create({ box: { display: 'grid' } })
    StyleSheet.create(() => ({ box: { padding: 4 } }))

    const Box = styled(Host)()
    const Panel = () => {
      const styles = useStyle(sheet)
      expectTypeOf(styles.container).toEqualTypeOf<SharedEntry>()
      return (
        <Box
          id="panel"
          style={[styles.container, false, { opacity: 0.9 }]}
          {...apply(styles.active)}
        />
      )
    }
    // @ts-expect-error a style prop is checked like a style
    ;<Box style={{ display: 'grid' }} />
    expectTypeOf(Panel).toBeFunction()
  })

  it('has one source type for both resolutions', () => {
    expectTypeOf(styled).toEqualTypeOf<SharedStyled<Theme>>()
    const own = createStyle({ palette: { primary: '#0000ff' } })
    own.styled(Host)(({ theme }) => {
      expectTypeOf(theme.palette.primary).toEqualTypeOf<string>()
      return { padding: 4 }
    })
    expectTypeOf<SharedStyleObject['padding']>().not.toBeAny()
  })
})

describe('the arithmetic helpers in a shared style', () => {
  it('are accepted as values, a negative margin included', () => {
    const own = createStyle({ space: [0, 4, 8] })
    const Box = own.styled(Host)(({ theme }) => ({
      marginLeft: negate(theme.space[2]),
      padding: multiply(theme.space[1], 2),
      gap: divide(theme.space[2], 2),
      height: subtract(theme.space[2], 2),
      width: add('50%', '10%'),
      top: negate('5%'),
      web: { margin: negate(theme.space[1]) },
      native: { margin: negate(theme.space[1]) },
    }))
    expectTypeOf(negate(8)).toEqualTypeOf<number>()
    expectTypeOf(add(1, 2)).toEqualTypeOf<number>()
    expectTypeOf(multiply('50%', 2)).toEqualTypeOf<number | `${number}%`>()
    expectTypeOf(Box).toBeFunction()
  })

  it('do not take a value that only the web computes', () => {
    const rejected = [
      // @ts-expect-error a reference string cannot be computed on React Native
      multiply('var(--space-2)', 2),
      // @ts-expect-error a length with a unit is not a percentage
      add('8px', 4),
    ]
    expectTypeOf(rejected).items.not.toBeAny()
    expect(rejected).toEqual(['calc(var(--space-2) * 2)', '12px'])
  })
})

describe('the web part of a shared style', () => {
  it('takes a computed key through at(), and its types are exported', () => {
    expectTypeOf<SharedWebStyle>().toEqualTypeOf<WebStyleObject>()
    expectTypeOf<WebNested>().toEqualTypeOf<WebStyleObject | null | undefined | false>()
    const breakpoint: string = '40em'
    const Box = styled(Host)({
      padding: 8,
      web: { gap: 8, ...at(`@media (width >= ${breakpoint})`, { gap: 16 }) },
    })
    render(<Box id="computed" />)
  })
})

describe('keyframes, globalStyles and Global in shared code', () => {
  it('types the steps, the handle and the props with the theme', () => {
    const own = createStyle({ palette: { text: '#111111' } })
    const fade = own.keyframes((theme) => ({ from: { opacity: 0, color: theme.palette.text } }))
    expectTypeOf(fade).toEqualTypeOf<string>()
    const base = own.globalStyles((theme) => ({ body: { color: theme.palette.text } }))
    expectTypeOf(base).toEqualTypeOf<GlobalStyles<{ palette: { text: string } }>>()
    // @ts-expect-error a key that the theme does not have
    own.globalStyles((theme) => ({ body: { color: theme.palette.missing } }))
    const spin = keyframes({ to: { opacity: 1 } })
    const Box = styled(Host)({ opacity: 1, web: { animation: `${spin} 1s` } })
    render(
      <>
        <own.Global styles={[base, { html: { margin: 0 } }]} />
        <Global styles={globalStyles({ body: { margin: 0 } })} />
        <Box id="animated" />
      </>
    )
  })
})

describe('the marks of a theme and the cache of a page, from @umber-style/react-hybrid', () => {
  it('gives back the type of the object it marks, and makes a cache from a key', () => {
    const settings = { depth: 3, label: 'x' }
    for (const mark of [variable, fallback, val, asIs]) {
      const marked = mark(settings)
      expectTypeOf(marked).toExtend<{ depth: number; label: string }>()
      // The mark is part of the type, as the core's: a part of a theme keeps its mode where the type reads it.
      expectTypeOf(marked).not.toEqualTypeOf<{ depth: number; label: string }>()
      expect(marked).toBe(settings)
    }
    const cache = createCache({ key: 'shared' })
    expectTypeOf(cache).toEqualTypeOf<UmberCache>()
    expect(cache.key).toBe('shared')
    expectTypeOf<UmberCacheOptions['key']>().toEqualTypeOf<string>()
  })
})

describe('defineTheme from @umber-style/react-hybrid', () => {
  it('keeps the type of the theme, adds $modes, and checks its paths', () => {
    const theme = defineTheme({
      palette: { primary: '#111' },
      settings: asIs({ depth: 3 }),
      $modes: { 'palette.primary': 'val' },
    })
    expectTypeOf(theme.palette.primary).toEqualTypeOf<string>()
    expectTypeOf(theme.settings.depth).toEqualTypeOf<number>()
    expectTypeOf(theme).toExtend<DefinedTheme<{ palette: { primary: string } }>>()
    expectTypeOf(theme.$modes).toExtend<ThemeModes<{ palette: { primary: string } }>>()
    expect(theme.$modes).toEqual({ settings: 'asIs', 'palette.primary': 'val' })
    const typo = () => {
      // @ts-expect-error a path that the theme does not have
      defineTheme({ palette: { primary: '#111' }, $modes: { 'palette.gone': 'val' } })
    }
    expect(typo).toBeTypeOf('function')
  })

  it('writes the marks into the type of $modes, and takes no brand into the theme', () => {
    const theme = defineTheme({
      sizes: asIs({ md: 4 }),
      grid: val({ cols: 12, inner: variable({ gap: 2 }) }),
    })
    expectTypeOf(theme.$modes.sizes).toEqualTypeOf<'asIs'>()
    expectTypeOf(theme.$modes['grid.inner']).toEqualTypeOf<'variable'>()
    expectTypeOf(theme).toExtend<{ sizes: Record<string, number> }>()
    expect(theme.$modes).toEqual({ sizes: 'asIs', grid: 'val', 'grid.inner': 'variable' })
  })
})

describe('Direction from @umber-style/react-hybrid', () => {
  it('takes ltr or rtl and children, and renders them', () => {
    expectTypeOf<DirectionProps['dir']>().toEqualTypeOf<'ltr' | 'rtl'>()
    // @ts-expect-error: a direction is ltr or rtl.
    const wrong = <Direction dir="up" />
    expect(wrong).toBeDefined()
    const { getByText } = render(
      <Direction dir="rtl">
        <span>inside</span>
      </Direction>
    )
    expect(getByText('inside').closest('[dir="rtl"]')).not.toBeNull()
  })
})

describe('mapProps of styled from @umber-style/react-hybrid', () => {
  it('checks the props of the component against the parameter, and the result where it is annotated', () => {
    interface TagProps {
      tone?: string
    }
    const Mapped = styled('div', { mapProps: (props: TagProps) => props })<TagProps>()
    // @ts-expect-error the component takes no `other`, which the parameter requires
    styled('div', { mapProps: (props: { other: number }) => props })<TagProps>()
    // @ts-expect-error the parameter of a destructuring that is not annotated is `unknown`
    styled('div', { mapProps: ({ tone, ...props }) => ({ ...props, tone }) })<TagProps>()
    // @ts-expect-error `tone` is a string, not a number
    styled('div', { mapProps: (props: TagProps): TagProps => ({ ...props, tone: 1 }) })<TagProps>()
    expect(Mapped).toBeDefined()
  })
})

describe('SharedAnyStyleInput from @umber-style/react-hybrid', () => {
  const byNumber: SharedStyleFunction<Theme, { a: number }> = ({ a }) => ({ padding: a })
  const byString: SharedStyleFunction<Theme, { b: string }> = ({ b }) => ({ web: { content: b } })
  const list: SharedAnyStyleInput<Theme>[] = [byNumber, byString, { opacity: 1 }]

  it('types a list of styles written for different props, with no cast', () => {
    const Plain = styled(Host)(...list)
    const Typed = styled(Host)<{ a: number; b: string }>(...list)
    expect(Plain).toBeDefined()
    expect(Typed).toBeDefined()
  })

  it('still checks a style object and what a style function returns', () => {
    // @ts-expect-error `bogus` is not a key of a shared style
    const objects: SharedAnyStyleInput<Theme>[] = [{ bogus: 1 }]
    // @ts-expect-error `bogus` is not a key of a shared style
    const functions: SharedAnyStyleInput<Theme>[] = [() => ({ bogus: 1 })]
    expect(objects.length + functions.length).toBe(2)
  })

  it('does not widen the props of the component', () => {
    const Typed = styled(Host)<{ a: number }>(...list)
    expectTypeOf<ComponentProps<typeof Typed>>().toHaveProperty('a').toEqualTypeOf<number>()
    expectTypeOf<ComponentProps<typeof Typed>>().not.toHaveProperty('other')
    // @ts-expect-error `other` is not a prop of the component
    render(<Typed a={1} other={2} />)
  })
})

describe('a length written with em(), and the arithmetic that keeps a unit', () => {
  it('takes em() where it takes a length, and on fontSize, letterSpacing and lineHeight', () => {
    const accepted = [
      styled(Host)({ padding: em(1), width: em(2), borderRadius: em(0.5), gap: em(1) }),
      styled(Host)({ fontSize: em(1.5), letterSpacing: em(-0.05), lineHeight: em(1.5) }),
    ]
    expectTypeOf(accepted).items.toBeFunction()
    expectTypeOf(em(1)).toEqualTypeOf<SharedEm>()
    expectTypeOf(em(1, 2)).toEqualTypeOf<[SharedEm, SharedEm]>()
    expectTypeOf(em(...([] as number[]))).toEqualTypeOf<SharedEm | SharedEm[]>()
    // @ts-expect-error fontSize takes em text only from em()
    styled(Host)({ fontSize: '1.5em' })
    // @ts-expect-error an em is not a number under a key that has no unit
    styled(Host)({ opacity: em(1) })
  })

  it('keeps the unit of em(), s(), deg() and turn()', () => {
    expectTypeOf(multiply(em(1), 2)).toEqualTypeOf<SharedEm>()
    expectTypeOf(divide(em(1), 2)).toEqualTypeOf<SharedEm>()
    expectTypeOf(negate(em(1))).toEqualTypeOf<SharedEm>()
    expectTypeOf(multiply(s(1), 2)).toEqualTypeOf<SharedS>()
    expectTypeOf(divide(deg(90), 2)).toEqualTypeOf<SharedDeg>()
    expectTypeOf(negate(turn(1))).toEqualTypeOf<SharedTurn>()
    expectTypeOf(add(em(1), em(2))).toEqualTypeOf<SharedEm>()
    expectTypeOf(subtract(s(1), s(0.5))).toEqualTypeOf<SharedS>()
    expectTypeOf(add(turn(1), turn(1))).toEqualTypeOf<SharedTurn>()
    expectTypeOf(add(deg(1), turn(1))).toEqualTypeOf<SharedDeg>()
    expectTypeOf(subtract(turn(1), deg(1))).toEqualTypeOf<SharedDeg>()
    expectTypeOf(multiply(multiply(em(1), 2), 2)).toEqualTypeOf<SharedEm>()
  })

  it('refuses a sum of two units', () => {
    const rejected = [
      // @ts-expect-error em and a number
      () => add(em(1), 4),
      // @ts-expect-error em and px
      () => add(em(1), px(4)),
      // @ts-expect-error em and rem
      () => add(em(1), rem(1)),
      // @ts-expect-error em and degrees
      () => subtract(em(1), deg(1)),
      // @ts-expect-error seconds and milliseconds
      () => add(s(1), ms(200)),
      // @ts-expect-error seconds and a turn
      () => subtract(s(1), turn(1)),
      // @ts-expect-error degrees and a percentage
      () => add(deg(1), '5%'),
    ]
    expectTypeOf(rejected).items.toBeFunction()
  })
})

describe('the animation driver of MotionOptions', () => {
  type Driver = NonNullable<MotionOptions['animated']>

  it("is the binding's in a program that loads the binding", () => {
    type Configured = NonNullable<Parameters<typeof nativeConfigure>[0]['animated']>
    expectTypeOf<Driver>().toEqualTypeOf<AnimatedDriver>()
    expectTypeOf<Driver>().toEqualTypeOf<Configured>()
  })

  it('types the parameters of a driver that is written against it', () => {
    const driver = (motion: ReturnType<Driver['bind']>): Driver => ({
      bind: (context) => {
        expectTypeOf(context.remBase).toEqualTypeOf<number>()
        return motion
      },
      layoutTransition: (timing) => {
        expectTypeOf(timing.duration).toEqualTypeOf<number>()
        return {}
      },
    })
    const still: ReturnType<Driver['bind']>['reduce'] = (style) => style
    expectTypeOf(driver).returns.toEqualTypeOf<AnimatedDriver>()
    expect(still({ opacity: 1 })).toEqual({ opacity: 1 })
  })
})

describe('the switch of a theme set from @umber-style/react-hybrid', () => {
  it('gives useSelectTheme the names of the themes and system', () => {
    const set = { light: {}, dark: {} }
    const useCheck = () => {
      const [current, setTheme, names] = useSelectTheme<typeof set>()
      expectTypeOf(current).toEqualTypeOf<'light' | 'dark' | 'system' | undefined>()
      expectTypeOf(names).toEqualTypeOf<readonly ('light' | 'dark' | 'system')[]>()
      setTheme('system')
      // @ts-expect-error a name that is not in themes
      setTheme('contrast')
    }
    expect(useCheck).toBeTypeOf('function')
  })
})
