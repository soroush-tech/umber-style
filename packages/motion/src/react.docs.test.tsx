// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { useRef } from 'react'
import { createCache } from '@umber-style/core'
import { CacheProvider, styled } from '@umber-style/react'
import { startManualClock, type ManualClock } from './frame'
import { useInView, useMotionValue, useSpringValue, useToggle } from './react'
import { on } from './trigger'

// The example of docs/motion.md#react-and-vue. The region is copied into the page as it is.

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

class FakeObserver {
  static last: FakeObserver | undefined
  constructor(readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    FakeObserver.last = this
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('the example of motion/react', () => {
  it('moves a bar with a spring, flips a toggle and reads whether it is in view, with no style attribute', async () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    // region: react
    const Card = styled('section', { name: 'Card' })({
      ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
    })
    const Bar = styled('div', { name: 'Bar' })({ height: 4, transformOrigin: 'left' })

    function Meter() {
      const ref = useRef<HTMLElement>(null)
      const isInView = useInView(ref, { amount: 0.5 })
      const [, toggle, props] = useToggle()
      const target = useMotionValue(0)
      const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
      return (
        <Card ref={ref} {...props}>
          <Bar style={{ transform: `scaleX(${eased})` }} />
          <button onClick={() => target.set(target.get() === 0 ? 1 : 0)}>move</button>
          <button onClick={toggle}>{isInView ? 'in view' : 'out of view'}</button>
        </Card>
      )
    }
    // endregion: react
    const cache = createCache({ prefix: 'rd1' })
    const { container } = render(
      <CacheProvider value={cache}>
        <Meter />
      </CacheProvider>
    )
    const section = container.querySelector('section')!
    const [move, flip] = [...container.querySelectorAll('button')]
    expect(flip.textContent).toBe('out of view')
    act(() =>
      FakeObserver.last!.callback([{ target: section, isIntersecting: true, intersectionRatio: 1 }])
    )
    expect(flip.textContent).toBe('in view')
    act(() => flip.click())
    expect(section.getAttribute('data-on')).toBe('')
    act(() => move.click())
    await act(async () => {
      for (let frames = 0; frames < 80; frames++) clock.advance(16)
    })
    const declared = [
      ...(document.head.querySelector<HTMLStyleElement>('style[data-style="rd1-values"]')?.sheet
        ?.cssRules ?? []),
    ]
      .map((rule) => rule.cssText.replaceAll(/\s+/g, ''))
      .join('')
    expect(declared).toMatch(/--rd1-value-\w+:1;/)
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
    vi.unstubAllGlobals()
  })
})
