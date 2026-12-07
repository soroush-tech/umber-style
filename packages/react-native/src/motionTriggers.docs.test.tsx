import { act, render } from '@testing-library/react'
import { createElement } from 'react'
import { animation, on, view } from '@umber-style/motion'
import {
  useInView,
  useScrollProgress,
  useTimelineProgress,
  useToggle,
} from '@umber-style/motion/react-native'
import { animated } from './animated'
import { createStyle } from './style'

type Props = Record<string, unknown>

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view', null, props.children as never)
  }
  return { View, calls }
}

const { styled, keyframes } = createStyle({ palette: {} }, { animated })
const { View, calls } = createStandIn()
const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })

beforeEach(() => {
  calls.length = 0
})

describe('the triggers of motion on React Native', () => {
  it('runs on(toggle) when the element is given the props of useToggle', () => {
    // region: react-native
    const Card = styled(View, { name: 'Card' })({
      opacity: 1,
      ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
    })

    function Panel() {
      const [, toggle, props] = useToggle()
      return <Card {...props} onPress={toggle} />
    }
    // endregion: react-native
    render(<Panel />)
    expect(calls.at(-1)?.style).toEqual([
      expect.objectContaining({
        opacity: 1,
        transitionProperty: 'opacity',
        transitionDuration: 200,
      }),
    ])
    act(() => (calls[calls.length - 1].onPress as () => void)())
    expect(calls.at(-1)?.style).toEqual([
      expect.objectContaining({
        opacity: 0.6,
        transitionProperty: 'opacity',
        transitionDuration: 200,
      }),
    ])
    expect(calls.at(-1)).not.toHaveProperty('data-on')
  })

  it('holds on(enter) until the element is in view, then runs it', () => {
    const Reveal = styled(View, { name: 'Reveal' })({
      opacity: 0,
      ...on('enter', animation({ keyframes: fade, duration: 400, fill: 'both' })),
    })
    const { rerender } = render(<Reveal />)
    expect(calls.at(-1)?.style).toEqual([
      expect.objectContaining({ animationPlayState: 'paused', animationFillMode: 'both' }),
    ])
    rerender(<Reveal data-umber-in-view="" />)
    expect(calls.at(-1)?.style).toEqual([
      expect.objectContaining({ animationPlayState: 'running', animationFillMode: 'both' }),
    ])
    expect(calls.at(-1)).not.toHaveProperty('data-umber-in-view')
  })

  it('plays on(enter) again at each entry with repeat: there is no animation until it is in view', () => {
    const Reveal = styled(View, { name: 'Reveal' })({
      opacity: 0,
      ...on('enter', animation({ keyframes: fade, duration: 400, fill: 'both' }), { repeat: true }),
    })
    const { rerender } = render(<Reveal />)
    expect(calls.at(-1)?.style).toEqual([expect.objectContaining({ animationName: 'none' })])
    rerender(<Reveal data-umber-in-view="" />)
    expect(calls.at(-1)?.style).toEqual([
      expect.objectContaining({
        animationName: expect.objectContaining({ name_: expect.any(String) }),
      }),
    ])
  })

  it('takes the hooks of scrolling, and gives the element the props that measure it', () => {
    // The default export of the animation library has the animated scroll view; the tests have a view for it.
    const Animated = { ScrollView: View }
    // region: scroll
    const Fade = styled(View, { name: 'Fade' })({ height: 120 })

    function Screen() {
      const scroll = useScrollProgress()
      const { isInView, props: inViewProps } = useInView({ scroll, amount: 0.5 })
      const { progress, props } = useTimelineProgress(view(), scroll, {
        start: 'entry 0%',
        end: 'cover 50%',
      })
      return (
        <Animated.ScrollView ref={scroll.ref} onScroll={scroll.onScroll} scrollEventThrottle={16}>
          <Fade {...props} style={{ opacity: progress }} />
          <Fade {...inViewProps} testID={isInView ? 'in' : 'out'} />
        </Animated.ScrollView>
      )
    }
    // endregion: scroll
    render(<Screen />)
    expect(calls.map((call) => call.testID)).toEqual([undefined, undefined, 'out'])
    expect(calls.at(-1)).toHaveProperty('onLayout')
    expect(calls.at(-2)).toHaveProperty('onLayout')
    expect(calls.at(-1)).not.toHaveProperty('data-umber-in-view')
  })
})
