import { render } from '@testing-library/react'
import { createElement } from 'react'
import { Pressable } from 'react-native'
import { keyframes, state } from '@umber-style/core'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { at, createStyle } from '../style'

const theme = {}
const spin = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'spin' })
const moving = { animationName: spin, animationDuration: '1s' }
const WIDE: string = '@media (min-width: 100px)'

type Props = Record<string, unknown>

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view')
  }
  return { View, calls }
}

/** The `pointerEvents` prop the element of `styles` gets when it is rendered with `props`. */
function readProp(styles: unknown[], props: Props = {}) {
  const { View, calls } = createStandIn()
  const { styled } = createStyle(theme, { animated })
  const Box = styled(View)(...(styles as []))
  render(createElement(Box, props))
  return calls.at(-1)?.pointerEvents
}

describe.each(['box-none', 'box-only'] as const)('pointerEvents: %s in a style', (value) => {
  const style = { pointerEvents: value }

  it('is the prop of the element from the result of a style function', () => {
    expect(readProp([() => style])).toBe(value)
  })

  it('is the prop from an object style', () => {
    expect(readProp([style])).toBe(value)
  })

  it('is the prop from a sheet entry, with a motion key too', () => {
    const { StyleSheet } = createStyle(theme, { animated })
    const sheet = StyleSheet.create({ still: style, moving: { ...style, ...moving } })

    expect(readProp([], { style: sheet.still })).toBe(value)
    expect(readProp([], { style: sheet.moving })).toBe(value)
  })

  it('is the prop from the style prop, a list in a list too', () => {
    expect(readProp([], { style })).toBe(value)
    expect(readProp([{ opacity: 1 }], { style: [[style], { height: 1 }] })).toBe(value)
  })

  it('is the prop from a part that a media query or a state chooses', () => {
    expect(readProp([{ [WIDE]: style }])).toBe(value)
    expect(readProp([at(state('disabled'), style)], { disabled: true })).toBe(value)
    expect(readProp([at(state('disabled'), style)])).toBeUndefined()
  })

  it('is the prop of an animated component, and from a style with a motion key', () => {
    expect(readProp([{ transitionDuration: '1s' }, () => style])).toBe(value)
    expect(readProp([{ ...style, ...moving }])).toBe(value)
  })
})

describe('the pointerEvents prop from a style', () => {
  it('leaves the style as it was', () => {
    const { View, calls } = createStandIn()
    const { styled } = createStyle(theme)
    const Box = styled(View)({ pointerEvents: 'box-none' })
    render(createElement(Box))

    expect(calls[0].style).toEqual([{ pointerEvents: 'box-none' }])
  })

  it('is the last value of the merged style, and only box-none or box-only', () => {
    const none = { pointerEvents: 'box-none' }

    expect(readProp([none, { height: 1 }])).toBe('box-none')
    expect(readProp([none, { pointerEvents: 'box-only' }])).toBe('box-only')
    expect(readProp([none, { pointerEvents: 'auto' }])).toBeUndefined()
    expect(readProp([none], { style: { pointerEvents: 'none' } })).toBeUndefined()
    expect(readProp([{ height: 1 }])).toBeUndefined()
  })

  it('does not replace the prop the caller gave', () => {
    expect(readProp([{ pointerEvents: 'box-none' }], { pointerEvents: 'auto' })).toBe('auto')
  })

  it('is not given to a Pressable whose style is a function of its press', () => {
    const { styled } = createStyle(theme)
    const Button = styled(Pressable)({ pointerEvents: 'box-only' }, at(state('pressed'), {}))
    render(createElement(Button, { testID: 'button' }))

    expect(platform.pressable('button').props.pointerEvents).toBeUndefined()
  })
})
