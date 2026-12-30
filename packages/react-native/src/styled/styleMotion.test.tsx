import { act, render } from '@testing-library/react'
import { createElement, type ElementType, useEffect } from 'react'
import { Pressable } from 'react-native'
import * as library from 'react-native-reanimated'
import { at, keyframes, state } from '@umber-style/core'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { createStyle } from '../style'

// Motion in the `style` prop of a styled component (docs/react-native.md, "Which components are wrapped").

/** A stand-in for `Animated.View`, which the library's own entry exports as a property of its default. */
const AnimatedView = vi.hoisted(() => {
  const calls: Record<string, unknown>[] = []
  return Object.assign(
    (props: Record<string, unknown>) => {
      calls.push(props)
      return null
    },
    { calls }
  )
})

// The library's official mock, but for the animated form of a component: the mock gives the component
// itself, which would hide that the element type changes.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<typeof library>()
  return {
    ...mock,
    default: { View: AnimatedView },
    createAnimatedComponent: (component: ElementType) =>
      function Animated(props: Record<string, unknown>) {
        return createElement(component, { ...props, isAnimatedForm: true })
      },
  }
})

type Props = Record<string, unknown>

/** A host view that records its props and counts its mounts. */
function createHost() {
  const log = { calls: [] as Props[], mounts: 0 }
  function Host(props: Props) {
    useEffect(() => {
      log.mounts += 1
    }, [])
    log.calls.push(props)
    return null
  }
  /** What the last render was given: its style as one object, and its form. */
  const last = () => {
    const props = log.calls.at(-1)!
    return {
      style: Object.assign({}, ...[props.style].flat(Infinity)) as Props,
      isAnimated: props.isAnimatedForm === true,
    }
  }
  return { Host, log, last }
}

const pulse = keyframes({ '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.4 } }, { label: 'pulse' })
const translated = { transitionProperty: 'opacity', transitionDuration: 150 }

/** A styling with the animated entry, and a component of it with no motion of its own. */
function make() {
  const style = createStyle({}, { animated })
  const host = createHost()
  return { ...style, ...host, Box: style.styled(host.Host)({ flex: 1 }) as ElementType }
}

afterEach(() => {
  platform.setReducedMotion(false)
  platform.forgetPressables()
})

describe('motion in the style prop', () => {
  it.each<[string, unknown]>([
    ['an object', { transition: 'opacity 150ms' }],
    ['a list', [{ opacity: 1 }, [false, { transition: 'opacity 150ms' }]]],
  ])('is translated and runs, in %s', (_, given) => {
    const { Box, log, last } = make()
    render(<Box style={given} />)
    expect(last().isAnimated).toBe(true)
    expect(last().style).toMatchObject(translated)
    expect(last().style).not.toHaveProperty('transition')
    expect(log.mounts).toBe(1)
  })

  it('is translated and runs, in a sheet entry, also one of a name of keyframes', () => {
    const { Box, StyleSheet, last } = make()
    const sheet = StyleSheet.create({ card: { animation: `${pulse} 1s infinite` } })
    render(<Box style={sheet.card} />)
    expect(last().isAnimated).toBe(true)
    expect(last().style).toMatchObject({ animationDuration: 1000 })
    expect(last().style.animationName).toHaveProperty('cssRules')
  })

  it('gives an entry that is translated already as the object it is', () => {
    const { Box, StyleSheet, log } = make()
    const sheet = StyleSheet.create({ card: { transition: 'opacity 150ms, transform 1s' } })
    const view = render(<Box style={sheet.card} />)
    view.rerender(<Box style={sheet.card} />)
    const entries = log.calls.map(({ style }) => (style as unknown[]).at(-1))
    expect(entries[1]).toBe(entries[0])
  })

  it.each<[string, object]>([
    ['a state part', at(state('pressed'), { transition: 'opacity 150ms' })],
    ['a media part', { '@media (min-width: 9000px)': { transition: 'opacity 150ms' } }],
    ['the native part of a part', at(state('pressed'), { native: { transitionDuration: 1 } })],
  ])('makes the component animated from its mount, in %s that does not apply yet', (_, part) => {
    const { Box, StyleSheet, log, last } = make()
    const sheet = StyleSheet.create({ card: { opacity: 1, ...part } })
    for (const given of [{ ...part }, sheet.card]) {
      const view = render(<Box style={given} />)
      expect(last().isAnimated).toBe(true)
      expect(last().style).not.toHaveProperty('transitionDuration')
      view.unmount()
    }
    expect(log.mounts).toBe(2)
  })

  it('mounts an instance once more where it first appears later, and keeps the form, for it alone', () => {
    const { Box, log, last } = make()
    const other = createHost()
    const view = render(<Box style={{ opacity: 1 }} />)
    expect(last().isAnimated).toBe(false)
    view.rerender(<Box style={{ transition: 'opacity 150ms' }} />)
    view.rerender(<Box style={{ opacity: 1 }} />)
    view.rerender(<Box />)
    view.rerender(<Box style={{ transition: 'opacity 150ms' }} />)
    expect(last().isAnimated).toBe(true)
    expect(log.mounts).toBe(2)
    render(<Box />)
    expect(last().isAnimated).toBe(false)
    expect(other.log.mounts).toBe(0)
  })

  it('leaves a component with no motion in style as it is', () => {
    const { Box, log, last } = make()
    const given = { native: { opacity: 1 }, web: { transition: 'opacity 1s' } }
    render(<Box style={[given, { opacity: 0.5 }]} />)
    expect(last().isAnimated).toBe(false)
    expect((log.calls[0].style as unknown[])[1]).toBe(given)
  })

  it('translates for an animated component of the library, which it does not wrap again', () => {
    const { styled } = createStyle({}, { animated })
    const Box = styled(AnimatedView as ElementType)({ flex: 1 })
    const view = render(<Box />)
    view.rerender(<Box style={{ transition: 'opacity 150ms' }} />)
    expect(library.default.View).toBe(AnimatedView)
    expect(AnimatedView.calls.at(-1)).not.toHaveProperty('isAnimatedForm')
    expect(AnimatedView.calls.at(-1)!.style).toMatchObject([{ flex: 1 }, translated])
  })

  it('is left out while the system asks for reduced motion', () => {
    platform.setReducedMotion(true)
    const { Box, last } = make()
    render(<Box style={{ opacity: 1, transition: 'opacity 150ms' }} />)
    act(() => platform.setReducedMotion(true))
    expect(last().style).toEqual({ flex: 1, opacity: 1 })
    act(() => platform.setReducedMotion(false))
    expect(last().style).toMatchObject(translated)
  })

  it('keeps the press of a Pressable that names pressed, so that the transition runs', () => {
    const { styled } = createStyle({}, { animated })
    const Button = styled(Pressable)({ opacity: 1, ...at(state('pressed'), { opacity: 0.7 }) })
    render(<Button testID="save" style={{ transition: 'opacity 150ms' }} />)
    const record = platform.pressable('save')
    act(() => record.pressIn())
    expect(record.style).toMatchObject([{ opacity: 0.7 }, translated])
    act(() => record.pressOut())
    expect(record.style).toMatchObject([{ opacity: 1 }, translated])
  })

  it('calls a function style of a Pressable kept animated with the press', () => {
    const { styled } = createStyle({}, { animated })
    const Button = styled(Pressable)({ ...at(state('disabled'), { opacity: 0.5 }) })
    const own = ({ pressed }: { pressed: boolean }) => ({ flex: pressed ? 2 : 1 })
    const view = render(<Button testID="save" style={{ transition: 'opacity 150ms' }} />)
    view.rerender(<Button testID="save" style={own as never} />)
    const record = platform.pressable('save')
    act(() => record.pressIn())
    expect(record.style).toEqual([{}, { flex: 2 }])
    act(() => record.pressOut())
    expect(record.style).toEqual([{}, { flex: 1 }])
  })
})
