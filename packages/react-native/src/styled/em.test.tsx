import { act, render, screen } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { at, state } from '@umber-style/core'
import { keep } from '@umber-style/rtl'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { em } from '../native'
import { createStyle } from '../style'
import acceptance from './em.acceptance.json'

const theme = { letterSpacings: { tight: em(-0.05) } }
const { styled, StyleSheet, css, apply, useStyle } = createStyle(theme)

type Component = (props: Record<string, unknown>) => ReactNode

const Words = styled(Text as never)() as never as Component

/** What the platform makes of the style list of the element with this test id: the keys in order, a later one winning. */
function readStyle(testID: string): Record<string, unknown> {
  const raw = screen.getByTestId(testID).getAttribute('data-style')
  return Object.assign({}, ...(JSON.parse(raw as string) as object[]))
}

/** The warnings given while `run` runs. */
function warningsOf(run: () => void): string[] {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  run()
  const texts = warn.mock.calls.map(([text]) => String(text))
  warn.mockRestore()
  return texts
}

/** A stand-in that records the styles it is given, for a component that is not `Text`. */
function createStandIn() {
  const calls: Record<string, unknown>[] = []
  const Host = (props: Record<string, unknown>) => {
    calls.push(props)
    return createElement('view', null, props.children as ReactNode)
  }
  /** The last style it was given, merged as the platform merges it. */
  const read = () => Object.assign({}, ...(calls.at(-1)?.style as object[])) as object
  return { Host, calls, read }
}

afterEach(() => platform.forgetPressables())

describe('an em in a styled component', () => {
  it("is read against the element's own fontSize, from a theme, from em() and written by hand", () => {
    const { fontSize, ems, points } = acceptance
    const Shared = styled(Text as never)({
      fontSize,
      letterSpacing: em(ems.letterSpacing),
      padding: em(ems.padding),
      marginTop: `${ems.marginTop}em`,
    }) as never as Component
    const Themed = styled(Text as never)(({ theme: tokens }) => ({
      letterSpacing: tokens.letterSpacings.tight,
      fontSize: 20,
    })) as never as Component
    const warnings = warningsOf(() =>
      render(
        createElement(
          View as never,
          null,
          createElement(Shared, { testID: 'shared' }),
          createElement(Themed, { testID: 'themed' })
        )
      )
    )
    expect(readStyle('shared')).toEqual({ fontSize, ...points })
    expect(readStyle('themed')).toEqual({ fontSize: 20, letterSpacing: -1 })
    expect(warnings).toEqual([])
  })

  it('takes a fontSize from the style prop or a later style, over its own', () => {
    const Title = styled(Text as never)({
      fontSize: 10,
      letterSpacing: em(0.1),
    }) as never as Component
    const Larger = styled(Title as never)({ fontSize: 30 }) as never as Component
    render(
      createElement(
        View as never,
        null,
        createElement(Title, { testID: 'prop', style: [{ fontSize: 20 }, { padding: '1em' }] }),
        createElement(Larger, { testID: 'later' })
      )
    )
    expect(readStyle('prop')).toEqual({ fontSize: 20, letterSpacing: 2, padding: 20 })
    expect(readStyle('later')).toEqual({ fontSize: 30, letterSpacing: 3 })
  })

  it('is read against the inherited text size by any styled component, not only a Text', () => {
    const { Host, read } = createStandIn()
    const other = createStandIn()
    const Panel = styled(View as never)({ fontSize: 20 }) as never as Component
    const Plain = styled(other.Host)() as never as Component
    const Sized = styled(Host)({ width: em(2) }) as never as Component
    const Label = styled(Text as never)({ letterSpacing: em(-0.05) }) as never as Component
    const warnings = warningsOf(() =>
      render(
        createElement(
          Panel,
          null,
          createElement(Sized),
          createElement(Label, { testID: 'label' }),
          createElement(Plain, { style: { height: em(1) } })
        )
      )
    )
    expect(read()).toEqual({ width: 40 })
    expect(readStyle('label')).toEqual({ fontSize: 20, letterSpacing: -1 })
    expect(other.read()).toEqual({ height: 20 })
    expect(warnings).toEqual([])
  })

  it('gives children the number, and an em fontSize multiplies down the tree', () => {
    const Root = styled(View as never)({ fontSize: 16 }) as never as Component
    const Up = styled(View as never)({
      fontSize: em(1.5),
      letterSpacing: em(0.5),
    }) as never as Component
    render(
      createElement(
        Root,
        null,
        createElement(
          Up,
          null,
          createElement(Up, null, createElement(Words, { testID: 'deep' })),
          createElement(Words, { testID: 'one' })
        )
      )
    )
    expect(readStyle('one')).toEqual({ fontSize: 24, letterSpacing: 12 })
    expect(readStyle('deep')).toEqual({ fontSize: 36, letterSpacing: 18 })
  })

  it('takes remBase with no size to read it against, and warns once for each component and value', () => {
    const custom = createStyle(theme, { remBase: 10 })
    const Lonely = custom.styled(Text as never, { name: 'Lonely' })({
      letterSpacing: em(-0.05),
      fontStyle: 'italic',
    }) as never as Component
    const warnings = warningsOf(() => {
      render(createElement(Lonely, { testID: 'first' }))
      render(createElement(Lonely, { testID: 'second' }))
    })
    expect(readStyle('second')).toEqual({ letterSpacing: -0.5, fontStyle: 'italic' })
    expect(warnings).toEqual([
      '@umber-style/react-native: Lonely: "letterSpacing: -0.05em" has no fontSize on its element or above it, so it is read against the base size 10 (remBase). Give the text a fontSize.',
    ])
  })

  it('reads an em fontSize against remBase with nothing above, and says so', () => {
    const Big = styled(Text as never, { name: 'Big' })({
      fontSize: em(2),
      padding: em(1),
    }) as never as Component
    const warnings = warningsOf(() => render(createElement(Big, { testID: 'big' })))
    expect(readStyle('big')).toEqual({ fontSize: 32, padding: 32 })
    expect(warnings).toEqual([
      '@umber-style/react-native: Big: "fontSize: 2em" has no fontSize above it, so it is read against the base size 16 (remBase). Give the text a fontSize.',
    ])
  })

  it('says nothing in production', () => {
    const environment = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      const Quiet = styled(Text as never)({ padding: em(3) }) as never as Component
      const sheet = StyleSheet.create({ quiet: { padding: em(3) } })
      const warnings = warningsOf(() => {
        render(createElement(Quiet, { testID: 'quiet' }))
        expect(sheet.quiet).toEqual({})
      })
      expect(readStyle('quiet')).toEqual({ padding: 48 })
      expect(warnings).toEqual([])
    } finally {
      process.env.NODE_ENV = environment
    }
  })

  it('is resolved in every kind of style: state, media and function parts', () => {
    const { Host, read } = createStandIn()
    const Part = styled(Host)(
      { fontSize: 10, ...at(state('disabled'), { fontSize: 20 }) },
      { '@media (min-width: 100px)': { padding: em(1) } } as never,
      () => ({ margin: em(2) })
    ) as never as Component
    const view = render(createElement(Part))
    expect(read()).toEqual({ fontSize: 10, padding: 10, margin: 20 })
    view.rerender(createElement(Part, { disabled: true }))
    expect(read()).toEqual({ fontSize: 20, padding: 20, margin: 40 })
  })

  it('follows a press of a Pressable that does not provide the scope', () => {
    const Panel = styled(View as never)({ fontSize: 20 }) as never as Component
    const Button = styled(Pressable as never)(
      at(state('pressed'), { padding: em(1) })
    ) as never as Component
    const Prop = styled(Pressable as never)(at(state('pressed'), {})) as never as Component
    render(createElement(Panel, null, createElement(Button, { testID: 'button' })))
    act(() => platform.pressable('button').pressIn())
    expect(platform.pressable('button').style).toEqual([{ padding: 20 }])
    render(
      createElement(
        Panel,
        null,
        createElement(Prop, {
          testID: 'prop',
          style: ({ pressed }: { pressed: boolean }) => (pressed ? { margin: '2em' } : {}),
        })
      )
    )
    act(() => platform.pressable('prop').pressIn())
    expect(platform.pressable('prop').style).toEqual([{}, { margin: 40 }])
  })

  it('gives the children of a press the size of that press', () => {
    const Button = styled(Pressable as never)({
      fontSize: 10,
      ...at(state('pressed'), { fontSize: em(2) }),
    }) as never as Component
    const Label = styled(Text as never)({ padding: em(1) }) as never as Component
    const Panel = styled(View as never)({ fontSize: 8 }) as never as Component
    render(
      createElement(
        Panel,
        null,
        createElement(Button, {
          testID: 'sized',
          children: () => createElement(Label, { testID: 'label' }),
        })
      )
    )
    expect(readStyle('label')).toEqual({ fontSize: 10, padding: 10 })
    act(() => platform.pressable('sized').pressIn())
    expect(readStyle('label')).toEqual({ fontSize: 16, padding: 16 })
  })

  it('is resolved in what the handler of a marked value made', () => {
    const { Host, read } = createStandIn()
    const Kept = styled(Host)({ fontSize: 20, width: keep(em(2)) as never }) as never as Component
    render(createElement(Kept))
    expect(read()).toEqual({ fontSize: 20, width: 40 })
  })

  it('is resolved for a component that animates', () => {
    const motion = createStyle(theme, { animated })
    const Fading = motion.styled(View as never)({
      fontSize: 20,
      padding: em(1),
      transition: 'padding 1s',
    }) as never as Component
    expect(() => render(createElement(Fading))).not.toThrow()
  })
})

describe('the types of an em', () => {
  it('take it in a style of a component and its style prop, only where it is a length', () => {
    const tight = theme.letterSpacings.tight
    const Label = styled(Text)({
      fontSize: em(1.5),
      letterSpacing: tight,
      lineHeight: '1.5em',
      padding: em(1),
      marginHorizontal: em(1),
      borderRadius: em(1),
      width: em(1),
      shadowOffset: { width: em(1), height: '1em' },
      textShadowOffset: { width: 1, height: em(1) },
      transform: [{ translateX: em(1) }, { translateY: '1em' }, { scale: 2 }],
    })
    styled(Text)(({ theme: tokens }) => ({ letterSpacing: tokens.letterSpacings.tight }))
    createElement(Label, { style: [{ letterSpacing: tight }, { borderWidth: em(1) }] })
    // @ts-expect-error opacity is not a length
    styled(View)({ opacity: em(1) })
    // @ts-expect-error nor is flex
    styled(View)({ flex: em(1) })
    // @ts-expect-error nor zIndex, in a function style
    styled(View)(() => ({ zIndex: em(1) }))
    // @ts-expect-error nor the opacity of a shadow
    styled(View)({ shadowOpacity: em(1) })
    // @ts-expect-error a scale is not a translation
    styled(View)({ transform: [{ scale: em(1) }] })
    // @ts-expect-error nor in the style prop
    createElement(Label, { style: { opacity: em(1) } })
    // @ts-expect-error other text is still refused under a length
    styled(Text)({ fontSize: '1vw' })
    // @ts-expect-error apply() takes a sheet's values, with no em
    apply({ letterSpacing: em(1) })
    StyleSheet.create((tokens) => ({
      // @ts-expect-error a sheet made from a function of the theme takes none either
      title: { letterSpacing: tokens.letterSpacings.tight },
    }))
  })
})

describe('an em in a style sheet', () => {
  it('is left out, with one warning that names the entry and the property', () => {
    const warnings = warningsOf(() => {
      const sheet = StyleSheet.create({
        // @ts-expect-error a sheet takes no em: what the run time does with one is tested here
        title: {
          fontSize: 20,
          letterSpacing: em(-0.05),
          shadowOffset: { width: '1em', height: 2 },
        },
      })
      expect(sheet.title).toEqual({ fontSize: 20 })
      // @ts-expect-error nor does css()
      expect(css({ fontSize: 20, letterSpacing: em(1) })).toEqual({ fontSize: 20 })
    })
    const reason =
      'is in em, which a style sheet does not take: its styles are made before any element, so there is no font size to read it against. The value is left out. Write it in a styled component, or write a number.'
    expect(warnings).toEqual([
      `@umber-style/react-native: sheet entry "title": "letterSpacing: -0.05em" ${reason}`,
      `@umber-style/react-native: sheet entry "title": "shadowOffset: 1em" ${reason}`,
      `@umber-style/react-native: css(): "letterSpacing: 1em" ${reason}`,
    ])
  })

  it('is left out of a themed sheet, of its window and condition entries, and of useStyle', () => {
    const sheet = StyleSheet.create(() => ({
      card: { padding: 4, ...({ '@media (min-width: 100px)': { margin: em(1) } } as object) },
      side: { ...at(state('pressed'), {}), width: em(1) },
    }))
    let entries: unknown
    function Screen() {
      entries = useStyle(sheet)
      return null
    }
    warningsOf(() => render(createElement(Screen)))
    expect(entries).toEqual({ card: { padding: 4 }, side: {} })
  })
})

describe('an em in the step of an animation', () => {
  it("is read against the step's own fontSize, else remBase with a warning", () => {
    const motion = createStyle(theme, { animated })
    const grow = motion.keyframes({
      from: { fontSize: 10, letterSpacing: em(1) },
      to: { padding: em(1) },
    })
    const warnings = warningsOf(() => {
      const Grown = motion.styled(View as never, { name: 'Grown' })({
        animation: `${grow} 1s`,
      }) as never as Component
      render(createElement(Grown))
    })
    expect(warnings).toEqual([
      expect.stringContaining('Grown: "padding: 1em" has no fontSize on its element or above it'),
    ])
  })
})
