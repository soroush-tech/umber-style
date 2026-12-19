// @vitest-environment jsdom
import { act, render } from '@testing-library/react'
import { StrictMode, createRef, type RefObject } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { createCache, type Cache } from '@umber-style/core'
import { CacheProvider } from '@umber-style/react'
import { startManualClock, type ManualClock } from './frame'
import type { StyleValue } from './styleValue'
import {
  useAnimate,
  useInView,
  useMotionValue,
  useSpringValue,
  useToggle,
  useTransformValue,
} from './react'
import { on } from './trigger'

let clock: ManualClock
let count = 0

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  vi.unstubAllGlobals()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** The declarations of the rules of the values of `prefix`, by variable. */
function readDeclared(prefix: string): Record<string, string> {
  const element = document.head.querySelector<HTMLStyleElement>(
    `style[data-style="${prefix}-values"]`
  )
  const declared: Record<string, string> = {}
  for (const outer of element?.sheet?.cssRules ?? []) {
    const { style } = (outer as CSSGroupingRule).cssRules[0] as CSSStyleRule
    declared[style[0]] = style.getPropertyValue(style[0])
  }
  return declared
}

/** A cache of a prefix of its own. */
const makeCache = (): Cache => createCache({ prefix: `mr${++count}` })

/** Lets the microtasks that follow an unmount run. */
const settle = () => act(() => Promise.resolve())

/** Runs frames of 16 ms. */
const run = (frames: number) =>
  act(() => {
    for (let index = 0; index < frames; index++) clock.advance(16)
  })

class FakeObserver {
  static last: FakeObserver | undefined
  static disconnected = 0
  constructor(readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    FakeObserver.last = this
  }
  observe() {}
  unobserve() {}
  disconnect() {
    FakeObserver.disconnected++
  }
}

describe('useMotionValue', () => {
  it('is made once, named from useId in the cache of the provider, and declared while mounted', async () => {
    const cache = makeCache()
    const seen: { renders: number; value?: StyleValue } = { renders: 0 }
    function Probe() {
      seen.renders++
      seen.value = useMotionValue(10, { unit: 'px' })
      return <div data-testid="probe" />
    }
    const { unmount } = render(
      <CacheProvider value={cache}>
        <Probe />
      </CacheProvider>
    )
    const value = seen.value!
    const name = (/--mr\d+-value-\w+/.exec(String(value)) as RegExpExecArray)[0]
    expect(readDeclared(cache.prefix)).toEqual({ [name]: '10px' })
    act(() => value.set(25))
    // No element is attached to it: the rule follows the set.
    expect(readDeclared(cache.prefix)).toEqual({ [name]: '25px' })
    expect(seen.renders).toBe(1)
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
    unmount()
    expect(readDeclared(cache.prefix)).toEqual({})
    await settle()
    value.set(30)
    expect(value.get()).toBe(25)
  })

  it('takes its cache from options when it is given, and the default style one when none is', () => {
    const own = makeCache()
    let value: StyleValue | undefined
    function Probe() {
      value = useMotionValue(1, { cache: own })
      return null
    }
    render(<Probe />)
    expect(String(value)).toContain(`--${own.prefix}-value-`)
    expect(Object.keys(readDeclared(own.prefix))).toHaveLength(1)
    let fallback: StyleValue | undefined
    function Plain() {
      fallback = useMotionValue(1)
      return null
    }
    render(<Plain />)
    expect(String(fallback)).toContain('--css-value-')
  })

  it('makes a value of a percentage and of text', () => {
    const cache = makeCache()
    const made: unknown[] = []
    function Probe() {
      made.push(useMotionValue('10%', { cache }), useMotionValue('#000', { cache }))
      return null
    }
    render(<Probe />)
    const [percent, text] = made as [{ get(): string }, { get(): string }]
    expect(percent.get()).toBe('10%')
    expect(text.get()).toBe('#000')
    expect(Object.values(readDeclared(cache.prefix)).sort()).toEqual(['#000', '10%'])
  })

  it('survives the unmount and mount of strict mode, and its rule is declared once', async () => {
    const cache = makeCache()
    let value: StyleValue | undefined
    function Probe() {
      value = useMotionValue(3, { cache })
      return null
    }
    const { unmount } = render(
      <StrictMode>
        <Probe />
      </StrictMode>
    )
    await settle()
    cache.css({ left: value! })
    act(() => value!.set(4))
    expect(Object.values(readDeclared(cache.prefix))).toEqual(['4'])
    unmount()
    await settle()
    expect(readDeclared(cache.prefix)).toEqual({})
  })
})

describe('useSpringValue', () => {
  it('follows its source on the frame loop, and stops following when the component unmounts', async () => {
    const cache = makeCache()
    let source: StyleValue | undefined
    let spring: StyleValue | undefined
    function Probe() {
      source = useMotionValue(0, { cache })
      spring = useSpringValue(source, { stiffness: 300, damping: 30, mass: 1, cache })
      return null
    }
    const { unmount } = render(<Probe />)
    act(() => source!.set(100))
    await run(80)
    expect(spring!.get()).toBe(100)
    expect(Object.keys(readDeclared(cache.prefix))).toHaveLength(2)
    unmount()
    await settle()
    expect(readDeclared(cache.prefix)).toEqual({})
  })

  it('takes a number as the first target', async () => {
    const cache = makeCache()
    let spring: StyleValue | undefined
    function Probe() {
      spring = useSpringValue(5, { stiffness: 300, damping: 30, mass: 1, cache })
      return null
    }
    render(<Probe />)
    expect(spring!.get()).toBe(5)
    act(() => spring!.set(50))
    await run(80)
    expect(spring!.get()).toBe(50)
  })
})

describe('useTransformValue', () => {
  it('works out a number of the values it reads, once per frame, and a text of them too', async () => {
    const cache = makeCache()
    let source: StyleValue | undefined
    let doubled: StyleValue | undefined
    let label: StyleValue<string> | undefined
    function Probe() {
      source = useMotionValue(2, { cache })
      doubled = useTransformValue(() => source!.get() * 2, { cache })
      label = useTransformValue(() => `${source!.get()}px`, { cache })
      return null
    }
    render(<Probe />)
    expect(doubled!.get()).toBe(4)
    act(() => source!.set(5))
    await run(2)
    expect(doubled!.get()).toBe(10)
    expect(label!.get()).toBe('5px')
  })
})

describe('useInView', () => {
  beforeEach(() => {
    FakeObserver.last = undefined
    FakeObserver.disconnected = 0
    vi.stubGlobal('IntersectionObserver', FakeObserver)
  })

  /** Calls the observer with an entry for the element. */
  const intersect = (target: Element, isIntersecting: boolean) =>
    act(() =>
      FakeObserver.last!.callback([
        { target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 },
      ])
    )

  it('is false until the element comes into view, false again when it leaves, and listens no more once unmounted', () => {
    const ref = createRef<HTMLDivElement>()
    const seen: boolean[] = []
    function Probe() {
      seen.push(useInView(ref, { margin: '10px', amount: 'some' }))
      return <div ref={ref} />
    }
    const { unmount } = render(<Probe />)
    expect(seen.at(-1)).toBe(false)
    const element = ref.current!
    intersect(element, true)
    expect(seen.at(-1)).toBe(true)
    intersect(element, false)
    expect(seen.at(-1)).toBe(false)
    unmount()
    expect(FakeObserver.disconnected).toBe(1)
  })

  it('listens to nothing while the ref holds no element', () => {
    const ref: RefObject<Element | null> = { current: null }
    function Probe() {
      return <i>{String(useInView(ref))}</i>
    }
    const { container } = render(<Probe />)
    expect(container.textContent).toBe('false')
    expect(FakeObserver.last).toBeUndefined()
  })
})

describe('useToggle', () => {
  it('flips, and gives data-on while on and no prop while off, the same object each time', () => {
    const seen: { isOn: boolean; props: object; toggle: () => void }[] = []
    function Probe() {
      const [isOn, toggle, props] = useToggle()
      seen.push({ isOn, props, toggle })
      return <button {...props} data-testid="button" onClick={toggle} />
    }
    const { getByTestId } = render(<Probe />)
    const button = getByTestId('button')
    expect(button.hasAttribute('data-on')).toBe(false)
    act(() => button.click())
    expect(button.getAttribute('data-on')).toBe('')
    act(() => button.click())
    expect(button.hasAttribute('data-on')).toBe(false)
    expect(seen.map((entry) => entry.isOn)).toEqual([false, true, false])
    expect(seen[0].props).toBe(seen[2].props)
    expect(seen[0].toggle).toBe(seen[1].toggle)
    expect(on('toggle', { opacity: 1 }, { duration: 100 })).toHaveProperty('&[data-on]')
  })

  it('starts on when it is told to', () => {
    function Probe() {
      const [isOn, , props] = useToggle(true)
      return <b data-testid="b" data-is-on={String(isOn)} {...props} />
    }
    const { getByTestId } = render(<Probe />)
    expect(getByTestId('b').getAttribute('data-on')).toBe('')
    expect(getByTestId('b').getAttribute('data-is-on')).toBe('true')
  })
})

describe('useAnimate', () => {
  it('is the same function for the life of the component, and stops its animations on unmount', async () => {
    const cache = makeCache()
    const seen: {
      animate: ReturnType<typeof useAnimate>
      value?: StyleValue
    }[] = []
    function Probe() {
      const animate = useAnimate()
      const value = useMotionValue(0, { cache })
      seen.push({ animate, value })
      return null
    }
    const { rerender, unmount } = render(<Probe />)
    rerender(<Probe />)
    expect(seen[0].animate).toBe(seen[1].animate)
    seen[0].animate(seen[0].value!, 100, { duration: 1000 })
    await run(10)
    const value = seen[0].value!
    expect(value.get()).toBeGreaterThan(0)
    unmount()
    const stopped = value.get()
    await run(10)
    expect(value.get()).toBe(stopped)
  })
})

describe('a server render and the browser', () => {
  it('name a value alike, so that hydration keeps the markup', async () => {
    const cache = makeCache()
    function Probe() {
      const value = useMotionValue(25, { unit: '%' })
      return <p data-name={String(value)} />
    }
    const tree = (
      <CacheProvider value={cache}>
        <Probe />
      </CacheProvider>
    )
    const html = renderToString(tree)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, tree)
    })
    expect(errors).not.toHaveBeenCalled()
    expect(container.innerHTML).toBe(html)
    expect(Object.values(readDeclared(cache.prefix))).toEqual(['25%'])
    act(() => root!.unmount())
    errors.mockRestore()
  })
})
