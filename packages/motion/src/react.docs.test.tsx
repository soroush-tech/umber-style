// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { useRef } from 'react'
import { createCache } from '@umber-style/core'
import { CacheProvider, styled } from '@umber-style/react'
import { startManualClock, type ManualClock } from './frame'
import { useInView, useMotionValue, useSpringValue, useToggle } from './react'
import { transition } from './transition'
import { on } from './trigger'

// The examples of react.docs.md and of docs/motion.md#a-size-that-pushes-content. Each region is copied
// into the page as it is.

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
  it('moves a bar with a spring, flips a toggle and reads whether it is in view, with the variable on the element that reads it', async () => {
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
    // The bar reads the value, so the engine writes its variable on the element, not in a rule.
    const written = [...container.querySelectorAll<HTMLElement>('[style]')]
    expect(written).toHaveLength(1)
    expect(written[0].style.getPropertyValue(written[0].style[0])).toBe('1')
    vi.unstubAllGlobals()
  })
})

describe('the examples of a size that pushes content', () => {
  const rulesOf = () =>
    [...document.head.querySelectorAll('style')].map((s) => s.textContent).join('')

  it('a push sidebar changes the columns of its parent', () => {
    // region: push-sidebar
    const Shell = styled('div')({
      display: 'grid',
      gridTemplateColumns: '240px 1fr',
      ...transition({ property: 'grid-template-columns', duration: 200 }),
      '&[data-collapsed]': { gridTemplateColumns: '64px 1fr' },
    })
    const Rail = styled('nav')({ overflow: 'hidden', whiteSpace: 'nowrap' })

    function PushSidebar({ isCollapsed = false }) {
      return (
        <Shell data-collapsed={isCollapsed || undefined}>
          <Rail>Navigation</Rail>
          <main>Content</main>
        </Shell>
      )
    }
    // endregion: push-sidebar
    const cache = createCache({ prefix: 'rd2' })
    const { container } = render(
      <CacheProvider value={cache}>
        <PushSidebar isCollapsed />
      </CacheProvider>
    )
    expect(container.querySelector('[data-collapsed]')).not.toBeNull()
    expect(rulesOf()).toContain('grid-template-columns:240px 1fr')
    expect(rulesOf()).toContain('grid-template-columns:64px 1fr')
    expect(rulesOf()).toContain('transition:grid-template-columns 200ms ease')
  })

  it('a collapse changes the row of its parent from 0fr to 1fr', () => {
    // region: collapse
    const Track = styled('div')({
      display: 'grid',
      gridTemplateRows: '0fr',
      ...transition({ property: 'grid-template-rows', duration: 200 }),
      '&[data-open]': { gridTemplateRows: '1fr' },
    })
    const Clip = styled('div')({ minHeight: 0, overflow: 'hidden' })

    function Collapse({ isOpen = false }) {
      return (
        <Track data-open={isOpen || undefined}>
          <Clip inert={!isOpen}>Content of any height</Clip>
        </Track>
      )
    }
    // endregion: collapse
    const cache = createCache({ prefix: 'rd3' })
    const { container } = render(
      <CacheProvider value={cache}>
        <Collapse />
      </CacheProvider>
    )
    expect(container.querySelector('[inert]')?.textContent).toBe('Content of any height')
    expect(rulesOf()).toContain('grid-template-rows:0fr')
    expect(rulesOf()).toContain('grid-template-rows:1fr')
    expect(rulesOf()).toContain('transition:grid-template-rows 200ms ease')
  })
})
