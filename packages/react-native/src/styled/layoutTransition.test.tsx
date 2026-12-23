import { act, render } from '@testing-library/react'
import { createElement } from 'react'
import { Pressable } from 'react-native'
import * as library from 'react-native-reanimated'
import { at, state } from '@umber-style/core'
import { useLayoutTransition } from '@umber-style/motion/react-native'
import { platform } from '../../vitest.react-native'
import { animated } from '../animated'
import { createStyle } from '../style'

/** A stand-in for `Animated.View`, which the library's own entry exports as a property of its default. */
const AnimatedView = vi.hoisted(() => (_props: Record<string, unknown>) => null)

// The library's official mock (see vitest.config.ts), with a spy on the function that wraps a component.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const mock = await importOriginal<typeof library>()
  return {
    ...mock,
    default: { View: AnimatedView },
    createAnimatedComponent: vi.fn(mock.createAnimatedComponent),
  }
})

const createAnimatedComponent = vi.mocked(library.createAnimatedComponent)
const theme = {}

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

afterEach(() => {
  platform.forgetPressables()
  createAnimatedComponent.mockClear()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

// First: the warning is made once for the program.
describe('the layout of useLayoutTransition without the animated entry', () => {
  it('leaves the component as it is, and warns once in development and not in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { styled } = createStyle(theme)
    const { View, calls } = createStandIn()
    const Box = styled(View)({ width: 64 })
    let layout: unknown
    function Screen() {
      const props = useLayoutTransition({ duration: 200 })
      layout = props.layout
      return (
        <>
          <Box {...props} />
          <Box {...props} />
        </>
      )
    }
    vi.stubEnv('NODE_ENV', 'production')
    render(<Screen />)
    expect(warn).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
    render(<Screen />)
    render(<Screen />)
    expect(warn.mock.calls).toEqual([
      [
        "@umber-style/react-native: the layout of useLayoutTransition() does not animate: the animated entry is not on, so a size changes at once. With react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: createStyle(theme, { animated }) or configure({ animated }).",
      ],
    ])
    expect(createAnimatedComponent).not.toHaveBeenCalled()
    expect(calls.at(-1)!.layout).toBe(layout)
  })
})

describe('a styled component given the layout of useLayoutTransition', () => {
  it('renders the animated form of its component and passes layout through, on a rail and on what it moves', () => {
    const { styled } = createStyle(theme, { animated })
    const { View, calls } = createStandIn()
    const Rail = styled(View)(({ isCollapsed }: { isCollapsed?: boolean }) => ({
      width: isCollapsed ? 64 : 240,
    }))
    const Main = styled(View)({ flex: 1 })
    let layout: unknown
    function Screen({ isCollapsed }: { isCollapsed?: boolean }) {
      const props = useLayoutTransition({ duration: 200 })
      layout = props.layout
      return (
        <>
          <Rail isCollapsed={isCollapsed} {...props} />
          <Main {...props} />
        </>
      )
    }
    const { rerender } = render(<Screen />)
    rerender(<Screen isCollapsed />)
    expect(createAnimatedComponent.mock.calls).toEqual([[View]])
    expect(calls.map((call) => call.layout)).toEqual([layout, layout, layout, layout])
    expect(calls.map((call) => call.style)).toEqual([
      [{ width: 240 }],
      [{ flex: 1 }],
      [{ width: 64 }],
      [{ flex: 1 }],
    ])
  })

  it('is not wrapped for a layout without the mark, or for one its filter drops', () => {
    const { styled } = createStyle(theme, { animated })
    const { View, calls } = createStandIn()
    const Plain = styled(View)({ flex: 1 })
    const Filtered = styled(View, { shouldForwardProp: (name) => name !== 'layout' })({ flex: 1 })
    function Screen() {
      const props = useLayoutTransition({ duration: 200 })
      return (
        <>
          <Plain layout={{}} />
          <Plain layout="none" />
          <Plain layout={null} />
          <Filtered {...props} />
        </>
      )
    }
    render(<Screen />)
    expect(createAnimatedComponent).not.toHaveBeenCalled()
    expect(calls.at(-1)!.layout).toBeUndefined()
  })

  it('does not wrap an animated component of the library again', () => {
    const { styled } = createStyle(theme, { animated })
    const Box = styled(AnimatedView)({ width: 64 })
    function Screen() {
      return <Box {...useLayoutTransition({ duration: 200 })} />
    }
    render(<Screen />)
    expect(library.default.View).toBe(AnimatedView)
    expect(createAnimatedComponent).not.toHaveBeenCalled()
  })

  it('gives a Pressable that names pressed a list, and its press is not followed, as for a live value', () => {
    const { styled } = createStyle(theme, { animated })
    const Button = styled(Pressable)({ opacity: 1, ...at(state('pressed'), { opacity: 0.7 }) })
    function Screen() {
      return <Button testID="moving" {...useLayoutTransition({ duration: 200 })} />
    }
    render(<Screen />)
    expect(createAnimatedComponent.mock.calls).toEqual([[Pressable]])
    act(() => platform.pressable('moving').pressIn())
    expect(platform.pressable('moving').props.style).toEqual([{ opacity: 1 }])
  })
})
