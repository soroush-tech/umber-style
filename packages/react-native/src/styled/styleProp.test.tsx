import { act, render } from '@testing-library/react'
import { createElement, type ElementType, type ReactNode, useEffect, useState } from 'react'
import { Pressable, StyleSheet as platformSheet, Text } from 'react-native'
import * as library from 'react-native-reanimated'
import { at, em, state } from '@umber-style/core'
import { on } from '@umber-style/motion'
import { dir, rtl } from '@umber-style/rtl'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { createDefaultStyle, createStyle } from '../style'
import { Direction } from './Direction'

vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<typeof library>()
  return {
    ...mock,
    createAnimatedComponent: (component: ElementType) =>
      function Animated(props: Record<string, unknown>) {
        return createElement(component, { ...props, isAnimatedForm: true })
      },
  }
})

type Props = Record<string, unknown>

const theme = { palette: { primary: '#0000ff' }, space: [0, 4, 8] }
const dark = { palette: { primary: '#8888ff' }, space: [0, 2, 4] }
const wide: string = '@media (min-width: 600px)'

/** A host view that records its props and counts its mounts. */
function createHost() {
  const log = { calls: [] as Props[], mounts: 0 }
  function Host(props: Props) {
    useEffect(() => {
      log.mounts += 1
    }, [])
    log.calls.push(props)
    return createElement('view', null, props.children as ReactNode)
  }
  const style = () => log.calls.at(-1)?.style
  const send = (name: string) =>
    act(() => {
      ;(log.calls.at(-1)?.[name] as (event: unknown) => void)?.({})
    })
  return { Host, log, style, send }
}

/** Renders `element` with a way to set what `style` it is given. */
function mount(element: (given: never) => ReactNode, first?: unknown) {
  let set: (value: unknown) => void = () => undefined
  function Screen() {
    const [given, setGiven] = useState<{ value: unknown }>({ value: first })
    set = (value) => setGiven({ value })
    return element(given.value as never)
  }
  const view = render(<Screen />)
  return { ...view, set: (value: unknown) => act(() => set(value)) }
}

const resize = (width: number) => act(() => platform.resize(width, 800))

const press = (testID: string, isDown = true) =>
  act(() => {
    const record = platform.pressable(testID)
    if (isDown) record.pressIn()
    else record.pressOut()
  })

afterEach(() => {
  platform.forgetPressables()
  platform.resize(400, 800)
  platform.setColorScheme('light')
  vi.restoreAllMocks()
})

const PRESSED = { ...at(state('pressed'), { opacity: 0.6 }) }

/** The `style` a test gives, in each form, all with a pressed part. */
function createForms() {
  const style = createStyle(theme)
  const objects = style.StyleSheet.create({ card: { padding: 1, ...PRESSED } })
  const sheet = style.StyleSheet.create((view) => ({
    card: { padding: view.space[1], ...PRESSED },
  }))
  const forms: [string, unknown, number][] = [
    ['an object', { padding: 1, ...PRESSED }, 1],
    ['a list', [{ padding: 1 }, [false, PRESSED]], 1],
    ['a sheet entry', objects.card, 1],
    ['a handle of a function sheet', sheet.card, 4],
  ]
  return { ...style, objects, sheet, forms }
}

/** The entries of `style` merged, as the platform merges a list. */
const merged = (style: unknown): Props => Object.assign({}, ...[style].flat(Infinity))

describe('a state in the style prop of a styled component', () => {
  it.each(createForms().forms)('is applied while pressed, given as %s', (_name, given, padding) => {
    const { styled } = createStyle(theme)
    const Button = styled(Pressable)({ opacity: 1 })
    render(<Button testID="save" style={given as never} />)
    const read = () => merged(platform.pressable('save').style)
    expect(read()).toEqual({ opacity: 1, padding })
    press('save')
    expect(read()).toEqual({ opacity: 0.6, padding })
    press('save', false)
    expect(read()).toEqual({ opacity: 1, padding })
  })

  it('is applied from useStyle, and for a prop where the component reports no press', () => {
    const { styled, sheet, useStyle } = createForms()
    const { Host, style } = createHost()
    const Box = styled(Host)()
    const Screen = ({ pressed }: { pressed?: boolean }) => (
      <Box pressed={pressed} style={useStyle(sheet).card} />
    )
    const view = render(<Screen />)
    expect(merged(style())).toEqual({ padding: 4 })
    view.rerender(<Screen pressed />)
    expect(merged(style())).toEqual({ padding: 4, opacity: 0.6 })
  })

  it('follows disabled, and hover and focus from the events, calling the handlers given', () => {
    const { styled } = createStyle(theme)
    const { Host, log, style, send } = createHost()
    const Box = styled(Host)({ opacity: 1 })
    const given = {
      ...at(state('disabled'), { opacity: 0.4 }),
      ...at(state('hovered'), { margin: 2 }),
      ...at(state('focused'), { borderWidth: 2 }),
    }
    const onFocus = vi.fn()
    const view = render(<Box style={given} onFocus={onFocus} />)
    expect(merged(style())).toEqual({ opacity: 1 })
    send('onHoverIn')
    send('onFocus')
    expect(merged(style())).toEqual({ opacity: 1, margin: 2, borderWidth: 2 })
    expect(onFocus).toHaveBeenCalledTimes(1)
    send('onHoverOut')
    send('onBlur')
    expect(merged(style())).toEqual({ opacity: 1 })
    view.rerender(<Box style={given} disabled />)
    expect(merged(style())).toEqual({ opacity: 0.4 })
    expect(log.calls.at(-1)?.disabled).toBe(true)
  })

  it('applies the states of on(), and a data attribute it tests', () => {
    const { styled } = createStyle(theme)
    const { Host, log, style, send } = createHost()
    const Box = styled(Host)()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const view = render(<Box style={on('hover', { opacity: 0.4 }, { duration: 400 })} />)
    send('onHoverIn')
    expect(merged(style()).opacity).toBe(0.4)
    view.rerender(<Box data-on="" style={on('toggle', { margin: 3 }, { duration: 400 })} />)
    expect(merged(style()).margin).toBe(3)
    expect(log.calls.at(-1)).not.toHaveProperty('data-on')
  })

  it('takes pressed, hovered and focused as props, which are not forwarded while it names a state', () => {
    const { styled } = createStyle(theme)
    const { Host, log, style } = createHost()
    const Box = styled(Host)()
    const view = render(<Box pressed hovered focused style={PRESSED} />)
    expect(merged(style())).toEqual({ opacity: 0.6 })
    expect(Object.keys(log.calls.at(-1) as Props)).toEqual(['style'])
    view.rerender(<Box pressed hovered focused style={{ opacity: 1 }} />)
    expect(log.calls.at(-1)).toMatchObject({ pressed: true, hovered: true, focused: true })
  })

  it('wins over the styles of the component, and lets theirs stay under its own states', () => {
    const { styled } = createStyle(theme)
    const { Host, style } = createHost()
    const Box = styled(Host)({ opacity: 1, ...at(state('pressed'), { opacity: 0.7, margin: 1 }) })
    const view = render(<Box pressed style={PRESSED} />)
    expect(merged(style())).toEqual({ opacity: 0.6, margin: 1 })
    view.rerender(<Box pressed style={{ opacity: 0.2 }} />)
    expect(merged(style())).toEqual({ opacity: 0.2, margin: 1 })
  })

  it('reads a state beside a function style that names one it does not keep', () => {
    const { styled } = createStyle(theme)
    const { Host, style, send } = createHost()
    const Box = styled(Host)(() => ({ ...at(state('hovered'), { margin: 2 }) }))
    render(<Box style={{ ...at(state('hovered'), { opacity: 0.5 }) }} />)
    send('onHoverIn')
    expect(merged(style())).toEqual({ margin: 2, opacity: 0.5 })
  })

  it('composes with a function style of a Pressable', () => {
    const { styled } = createStyle(theme)
    const Button = styled(Pressable)({ ...at(state('pressed'), { margin: 1 }) })
    render(
      <Button testID="save" style={(({ pressed }: Props) => ({ flex: +!!pressed })) as never} />
    )
    press('save')
    expect(merged(platform.pressable('save').style)).toEqual({ margin: 1, flex: 1 })
  })

  it('reads an em of the style and of a part of it against the font size of the element', () => {
    const { styled } = createStyle(theme)
    const { Host, style } = createHost()
    const Box = styled(Host)({ fontSize: 10 })
    render(<Box pressed style={{ padding: em(1), ...at(state('pressed'), { margin: em(2) }) }} />)
    expect(merged(style())).toEqual({ fontSize: 10, padding: 10, margin: 20 })
  })
})

describe('a media query or a theme condition in the style prop', () => {
  it('follows the window, given as an object or an entry of either sheet', () => {
    const style = createStyle(theme)
    const objects = style.StyleSheet.create({ card: { [wide]: { margin: 2 } } })
    const sheet = style.StyleSheet.create(() => ({ card: { [wide]: { padding: 3 } } }))
    const { Host, style: read } = createHost()
    const Box = style.styled(Host)()
    render(<Box style={[{ [wide]: { opacity: 0.5 } } as never, objects.card, sheet.card]} />)
    expect(merged(read())).toEqual({})
    resize(700)
    expect(merged(read())).toEqual({ opacity: 0.5, margin: 2, padding: 3 })
    resize(400)
    expect(merged(read())).toEqual({})
  })

  it('is matched against the provider, after a theme switch too, and the system color scheme', () => {
    const { styled, when, whenScheme, ThemeProvider, StyleSheet } = createStyle(theme)
    const sheet = StyleSheet.create({ card: { [when(dark)]: { margin: 3 } } })
    const { Host, style } = createHost()
    const Box = styled(Host)()
    const given = [
      { [when(dark)]: { opacity: 0.5 }, [whenScheme('dark')]: { flex: 1 } },
      sheet.card,
    ]
    const view = mount(
      (value) => (
        <ThemeProvider theme={value}>
          <Box style={given} />
        </ThemeProvider>
      ),
      theme
    )
    expect(merged(style())).toEqual({})
    view.set(dark)
    expect(merged(style())).toEqual({ opacity: 0.5, margin: 3 })
    act(() => platform.setColorScheme('dark'))
    expect(merged(style())).toEqual({ opacity: 0.5, flex: 1, margin: 3 })
  })

  it('gives the same object for an entry while nothing it reads changes', () => {
    const { styled, StyleSheet } = createStyle(theme)
    const sheet = StyleSheet.create({ card: { [wide]: { margin: 2 } } })
    const { Host, log } = createHost()
    const Box = styled(Host)()
    const view = render(<Box style={sheet.card} />)
    view.rerender(<Box style={sheet.card} />)
    const [first, second] = log.calls.map((call) => (call.style as object[])[0])
    expect(second).toBe(first)
  })
})

describe('the entry of a sheet', () => {
  it('stays the registered style of a plain view, without its parts', () => {
    const create = vi.mocked(platformSheet.create)
    const { StyleSheet } = createStyle(theme)
    const sheet = StyleSheet.create({ card: { padding: 1, ...PRESSED } })
    const { card } = sheet
    expect(card).toEqual({ padding: 1 })
    expect(create.mock.results.at(-1)?.value.card).toBe(card)
  })

  it('keeps a data attribute it tests, which the component then does not forward', () => {
    const { styled, StyleSheet } = createStyle(theme)
    const sheet = StyleSheet.create({
      card: { '&[data-on]': { margin: 3 }, ...PRESSED } as never,
    })
    const { Host, log, style } = createHost()
    const Box = styled(Host)()
    render(<Box data-on="" style={[sheet.card, sheet.card]} />)
    expect(merged(style())).toEqual({ margin: 3 })
    expect(log.calls.at(-1)).not.toHaveProperty('data-on')
  })

  it('keeps its parts through apply(), where a later entry covers one of its keys', () => {
    const { styled, StyleSheet, apply } = createStyle(theme)
    const sheet = StyleSheet.create({
      card: { marginLeft: 1, ...PRESSED },
      wide: { margin: 2 },
    })
    const { Host, style } = createHost()
    const Box = styled(Host)()
    render(<Box pressed {...apply(sheet.card, sheet.wide)} />)
    expect(merged(style())).toEqual({ opacity: 0.6, margin: 2 })
  })

  it('keeps its parts through the plugins of useStyle, resolved for the direction', () => {
    const native = createDefaultStyle()
    native.configure({ plugins: [rtl()] })
    const { styled, StyleSheet, useStyle } = native
    const sheet = StyleSheet.create({
      card: { ...at(state('pressed'), { shadowOffset: { width: 3, height: 1 } }) },
      side: { marginLeft: dir({ ltr: 1, rtl: 2 }), ...PRESSED },
    })
    const { Host, style } = createHost()
    const Box = styled(Host)()
    const Screen = () => {
      const { card, side } = useStyle(sheet)
      return <Box pressed style={[card, side]} />
    }
    render(
      <Direction dir="rtl">
        <Screen />
      </Direction>
    )
    expect(merged(style())).toEqual({
      shadowOffset: { width: -3, height: 1 },
      marginLeft: 2,
      opacity: 0.6,
    })
  })
})

describe('the example of docs/react-native.md', () => {
  it('applies the pressed part of a sheet entry given in style', () => {
    const { styled, StyleSheet } = createStyle(theme)
    const sheet = StyleSheet.create({
      card: { padding: 1, ...at(state('pressed'), { opacity: 0.6 }) },
    })
    const Button = styled(Pressable)({ opacity: 1 })

    // opacity 1, and 0.6 while pressed
    const Screen = () => <Button testID="card" style={sheet.card} />
    render(<Screen />)
    expect(merged(platform.pressable('card').style)).toEqual({ opacity: 1, padding: 1 })
    press('card')
    expect(merged(platform.pressable('card').style)).toEqual({ opacity: 0.6, padding: 1 })
  })
})

describe('no remount when keys come and go in the style prop', () => {
  const sheet = createStyle(theme).StyleSheet.create(() => ({ card: { padding: 3, ...PRESSED } }))
  const steps: unknown[] = [
    { ...PRESSED },
    { ...at(state('hovered'), { margin: 1 }) },
    { [wide]: { margin: 2 } },
    sheet.card,
    { flex: 1 },
    undefined,
  ]

  it('for a component with fixed styles, a function style or a media key, and one with mapProps', () => {
    const { styled } = createStyle(theme)
    const hosts = [createHost(), createHost(), createHost(), createHost()]
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const boxes = [
      styled(hosts[0].Host)({ opacity: 1 }),
      styled(hosts[1].Host)(() => ({ opacity: 1 })),
      styled(hosts[2].Host)({ [wide]: { opacity: 1 } }),
      styled(hosts[3].Host, { mapProps: (props: Props) => props } as never)(),
    ]
    const view = mount((given) => boxes.map((Box, i) => <Box key={i} style={given} />))
    for (const step of steps) view.set(step)
    expect(hosts.map((host) => host.log.mounts)).toEqual([1, 1, 1, 1])
    expect(errors).not.toHaveBeenCalled()
  })

  it('for a provider of the text scope, with element or function children', () => {
    const { styled } = createStyle(theme)
    let mounts = 0
    function Child() {
      useEffect(() => {
        mounts += 1
      }, [])
      return null
    }
    const Card = styled(Pressable)({ color: 'red' })
    const view = mount((given) => (
      <>
        <Card testID="plain" style={given}>
          <Child />
        </Card>
        <Card testID="function" style={given}>
          {() => <Child />}
        </Card>
        <Card testID="text" style={given}>
          <Text>x</Text>
        </Card>
      </>
    ))
    for (const step of steps) view.set(step)
    expect(mounts).toBe(2)
  })

  it('keeps what the events told while the state is out of the style, and the function of a Pressable that was pressed', () => {
    const { styled } = createStyle(theme)
    const { Host, log, style, send } = createHost()
    const Box = styled(Host)()
    const hover = { ...at(state('hovered'), { margin: 1 }) }
    const view = mount((given) => <Box style={given} />, hover)
    send('onHoverIn')
    view.set(undefined)
    send('onHoverOut')
    expect(log.calls.at(-1)).not.toHaveProperty('onHoverIn')
    view.set(hover)
    expect(merged(style())).toEqual({})

    const Button = styled(Pressable)()
    const button = mount((given) => <Button testID="save" style={given} />, PRESSED)
    press('save')
    button.set(undefined)
    press('save', false)
    button.set(PRESSED)
    expect(merged(platform.pressable('save').style)).toEqual({})
  })
})

describe('the style prop of an animated component', () => {
  it('is told its press by its events, and keeps one element', () => {
    const { styled } = createStyle(theme, { animated })
    const Button = styled(Pressable)({ transitionProperty: 'opacity', opacity: 1 })
    render(<Button testID="save" style={PRESSED} />)
    const read = () => merged(platform.pressable('save').style).opacity
    expect(read()).toBe(1)
    press('save')
    expect(read()).toBe(0.6)
    press('save', false)
    expect(read()).toBe(1)
  })

  it('makes the component animated, and translates the motion of an object with a part', () => {
    const { styled } = createStyle(theme, { animated })
    const { Host, log, style } = createHost()
    const Box = styled(Host)()
    render(<Box style={{ transition: 'opacity 200ms', ...at(state('pressed'), { flex: 1 }) }} />)
    expect(log.calls.at(-1)).toHaveProperty('isAnimatedForm', true)
    expect(merged(style())).toMatchObject({ transitionDuration: 200 })
  })

  it('leaves a shared value given as a whole style as it is, without reading it', () => {
    const { styled } = createStyle(theme, { animated })
    const read = vi.fn()
    const value = {
      _isReanimatedSharedValue: true,
      get value() {
        read()
        return 1
      },
    }
    const { Host, style } = createHost()
    const Box = styled(Host)()
    render(<Box style={[value, { ...at(state('pressed'), { flex: 1 }) }] as never} />)
    expect((style() as unknown[])[0]).toBe(value)
    expect(read).not.toHaveBeenCalled()
  })

  it('has the states of a style where the component is animated, and a plain view does not', () => {
    const { styled } = createStyle(theme, { animated })
    const { Host, style, send } = createHost()
    const Box = styled(Host)({ transitionProperty: 'opacity' })
    render(<Box style={{ ...at(state('hovered'), { opacity: 0.4 }) }} />)
    send('onHoverIn')
    expect(merged(style()).opacity).toBe(0.4)
  })
})
