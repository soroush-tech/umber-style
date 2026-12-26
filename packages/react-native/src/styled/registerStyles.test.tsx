import { render } from '@testing-library/react'
import { createElement } from 'react'
import { StyleSheet } from 'react-native'
import { keyframes } from '@umber-style/core'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { createStyle } from '../style'

const theme = {}
const spin = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'spin' })
const moving = { width: 40, animationName: spin, animationDuration: '1200ms' }
const movingProps = { width: 40, animationDuration: 1200 }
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

/**
 * `create` as the web build's behaves in development: it deletes `animation` and `animationName` from the
 * objects it is given, and returns them.
 */
function refuseAnimationNames() {
  vi.mocked(StyleSheet.create).mockImplementation(<T,>(styles: T): T => {
    for (const style of Object.values(styles as Record<string, Props>)) {
      delete style.animation
      delete style.animationName
    }
    return styles
  })
}

/** Every style the platform was given to register. */
const readRegistered = () =>
  vi.mocked(StyleSheet.create).mock.calls.flatMap(([styles]) => Object.values(styles as object))

/** The `style` list of the last render. */
const readStyle = (calls: Props[]) => calls.at(-1)?.style as Props[]

beforeEach(() => {
  vi.mocked(StyleSheet.create).mockClear()
  refuseAnimationNames()
})

afterEach(() => {
  vi.mocked(StyleSheet.create).mockImplementation(<T,>(styles: T): T => styles)
  platform.setReducedMotion(false)
})

describe('object styles with motion keys, on a platform whose StyleSheet refuses them', () => {
  it('reach a styled component whole, and the other styles are registered once', () => {
    const { View, calls } = createStandIn()
    const { styled } = createStyle(theme, { animated })
    const Spinner = styled(View)(moving, { height: 40 })
    render(createElement(Spinner))
    render(createElement(Spinner))

    const [first, second] = readStyle(calls)
    expect(first).toMatchObject(movingProps)
    expect(first).toHaveProperty('animationName')
    expect(second).toEqual({ height: 40 })
    expect(readRegistered()).toEqual([{ height: 40 }])
    expect(calls[0].style).toEqual(calls[1].style)
    expect(readStyle(calls)[0]).toBe((calls[0].style as Props[])[0])
  })

  it('reach it from a media query, with a transition', () => {
    const { View, calls } = createStandIn()
    const { styled } = createStyle(theme, { animated })
    const Spinner = styled(View)({
      transitionDuration: '1s',
      [WIDE]: { animationName: spin },
    })
    render(createElement(Spinner))

    const [style] = readStyle(calls)
    expect(style).toMatchObject({ transitionDuration: 1000 })
    expect(style).toHaveProperty('animationName')
    expect(readRegistered()).toEqual([])
  })

  it('reach the entries of a sheet, made from an object or from a function of the theme', () => {
    const { StyleSheet: sheets, useStyle } = createStyle(theme, { animated })
    const plain = sheets.create({ spinner: moving, box: { height: 40 } })
    const themed = sheets.create(() => ({
      spinner: { ...moving, [WIDE]: { height: 8 } },
    }))
    let read: Props = {}
    const Probe = () => {
      read = useStyle(themed) as unknown as Props
      return null
    }
    render(createElement(Probe))

    expect(plain.spinner).toMatchObject(movingProps)
    expect(plain.spinner).toHaveProperty('animationName')
    expect(plain.box).toEqual({ height: 40 })
    expect(read.spinner).toMatchObject({ ...movingProps, height: 8 })
    expect(read.spinner).toHaveProperty('animationName')
    expect(readRegistered()).toEqual([{ height: 40 }])
  })
})
