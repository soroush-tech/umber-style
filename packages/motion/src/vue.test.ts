// @vitest-environment jsdom
import { createApp, createSSRApp, defineComponent, h, nextTick, ref, type App } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createCache, type Cache } from '@umber-style/core'
import { CacheProvider } from '@umber-style/vue'
import { startManualClock, type ManualClock } from './frame'
import type { StyleValue } from './styleValue'
import {
  useAnimate,
  useInView,
  useMotionValue,
  useSpringValue,
  useToggle,
  useTransformValue,
} from './vue'

let clock: ManualClock
let count = 0
const apps: App[] = []

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  for (const app of apps.splice(0)) app.unmount()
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
const makeCache = (): Cache => createCache({ prefix: `mv${++count}` })

/** Mounts a component whose setup is `setup`, under the provider of `cache` when one is given. */
function mount(setup: () => () => unknown, cache?: Cache) {
  const Probe = defineComponent({ setup })
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp(
    cache === undefined
      ? Probe
      : defineComponent({
          setup: () => () => h(CacheProvider, { value: cache }, () => h(Probe)),
        })
  )
  app.mount(container)
  apps.push(app)
  return { app, container }
}

/** Runs frames of 16 ms. */
const run = (frames: number) => {
  for (let index = 0; index < frames; index++) clock.advance(16)
}

/** Lets the microtasks that follow an unmount run. */
const settle = () => nextTick()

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
  it('is named from useId in the cache of the provider, declared when mounted and removed when unmounted', async () => {
    const cache = makeCache()
    let value: StyleValue | undefined
    const { app } = mount(() => {
      value = useMotionValue(10, { unit: 'px' })
      return () => h('div')
    }, cache)
    const name = (/--mv\d+-value-\w+/.exec(String(value)) as RegExpExecArray)[0]
    expect(readDeclared(cache.prefix)).toEqual({ [name]: '10px' })
    value!.set(25)
    // No element is attached to it: the rule follows the set.
    expect(readDeclared(cache.prefix)).toEqual({ [name]: '25px' })
    expect(document.querySelectorAll('[style]')).toHaveLength(0)
    app.unmount()
    apps.length = 0
    expect(readDeclared(cache.prefix)).toEqual({})
    await settle()
    await Promise.resolve()
    value!.set(30)
    expect(value!.get()).toBe(25)
  })

  it('takes its cache from options, and from the default style when none is given', () => {
    const own = makeCache()
    let fallback: StyleValue | undefined
    let given: StyleValue | undefined
    mount(() => {
      given = useMotionValue(1, { cache: own })
      fallback = useMotionValue(1)
      return () => h('div')
    })
    expect(String(given)).toContain(`--${own.prefix}-value-`)
    expect(String(fallback)).toContain('--css-value-')
    expect(Object.keys(readDeclared(own.prefix))).toHaveLength(1)
  })

  it('makes a value of a percentage and of text', () => {
    const cache = makeCache()
    const made: { get(): string }[] = []
    mount(() => {
      made.push(useMotionValue('10%', { cache }), useMotionValue('#000', { cache }))
      return () => h('div')
    })
    expect(made.map((value) => value.get())).toEqual(['10%', '#000'])
  })
})

describe('useSpringValue and useTransformValue', () => {
  it('follow a source on the frame loop', () => {
    const cache = makeCache()
    let source: StyleValue | undefined
    let spring: StyleValue | undefined
    let doubled: StyleValue | undefined
    let label: StyleValue<string> | undefined
    mount(() => {
      source = useMotionValue(0, { cache })
      spring = useSpringValue(source, { stiffness: 300, damping: 30, mass: 1, cache })
      doubled = useTransformValue(() => source!.get() * 2, { cache })
      label = useTransformValue(() => `${source!.get()}px`, { cache })
      return () => h('div')
    })
    source!.set(100)
    run(80)
    expect(spring!.get()).toBe(100)
    expect(doubled!.get()).toBe(200)
    expect(label!.get()).toBe('100px')
    expect(Object.keys(readDeclared(cache.prefix))).toHaveLength(4)
  })

  it('takes a number as the first target of a spring', () => {
    const cache = makeCache()
    let spring: StyleValue | undefined
    mount(() => {
      spring = useSpringValue(5, { stiffness: 300, damping: 30, mass: 1, cache })
      return () => h('div')
    })
    expect(spring!.get()).toBe(5)
    spring!.set(50)
    run(80)
    expect(spring!.get()).toBe(50)
  })
})

describe('useInView', () => {
  beforeEach(() => {
    FakeObserver.last = undefined
    FakeObserver.disconnected = 0
    vi.stubGlobal('IntersectionObserver', FakeObserver)
  })

  it('is false until the element of the ref comes into view, false again when it leaves, and listens no more once unmounted', async () => {
    const target = ref<Element | null>(null)
    let isInView: ReturnType<typeof useInView> | undefined
    const { app } = mount(() => {
      isInView = useInView(target, { margin: '10px' })
      return () => h('div', { ref: target })
    })
    await nextTick()
    expect(isInView!.value).toBe(false)
    const element = target.value!
    const intersect = (isIntersecting: boolean) =>
      FakeObserver.last!.callback([
        { target: element, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 },
      ])
    intersect(true)
    expect(isInView!.value).toBe(true)
    intersect(false)
    expect(isInView!.value).toBe(false)
    app.unmount()
    apps.length = 0
    expect(FakeObserver.disconnected).toBe(1)
  })

  it('takes a getter, and listens to nothing while there is no element', async () => {
    let isInView: ReturnType<typeof useInView> | undefined
    mount(() => {
      isInView = useInView(() => undefined)
      return () => h('div')
    })
    await nextTick()
    expect(isInView!.value).toBe(false)
    expect(FakeObserver.last).toBeUndefined()
    mount(() => {
      isInView = useInView(() => null)
      return () => h('div')
    })
    expect(FakeObserver.last).toBeUndefined()
  })
})

describe('useToggle', () => {
  it('flips, and gives data-on while on and no prop while off', () => {
    let state: ReturnType<typeof useToggle> | undefined
    const { container } = mount(() => {
      state = useToggle()
      const [, , props] = state
      return () => h('button', { ...props.value })
    })
    const [isOn, toggle, props] = state!
    const button = container.querySelector('button')!
    expect(isOn.value).toBe(false)
    expect(props.value).toEqual({})
    expect(button.hasAttribute('data-on')).toBe(false)
    toggle()
    expect(isOn.value).toBe(true)
    expect(props.value).toEqual({ 'data-on': '' })
    toggle()
    expect(isOn.value).toBe(false)
  })

  it('starts on when it is told to', () => {
    let state: ReturnType<typeof useToggle> | undefined
    mount(() => {
      state = useToggle(true)
      return () => h('div')
    })
    expect(state![0].value).toBe(true)
    expect(state![2].value).toEqual({ 'data-on': '' })
  })
})

describe('useAnimate', () => {
  it('stops its animations when the component unmounts', () => {
    const cache = makeCache()
    let value: StyleValue | undefined
    const { app } = mount(() => {
      const animate = useAnimate()
      value = useMotionValue(0, { cache })
      animate(value, 100, { duration: 1000 })
      return () => h('div')
    })
    run(10)
    expect(value!.get()).toBeGreaterThan(0)
    app.unmount()
    apps.length = 0
    const stopped = value!.get()
    run(10)
    expect(value!.get()).toBe(stopped)
  })
})

describe('a server render and the browser', () => {
  it('name a value alike, so that hydration keeps the markup', async () => {
    const cache = makeCache()
    const Probe = defineComponent({
      setup() {
        const value = useMotionValue(25, { unit: '%' })
        return () => h('p', { 'data-name': String(value) })
      },
    })
    const Root = defineComponent({
      setup: () => () => h(CacheProvider, { value: cache }, () => h(Probe)),
    })
    const html = await renderToString(createSSRApp(Root))
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const app = createSSRApp(Root)
    app.mount(container)
    apps.push(app)
    expect(warn).not.toHaveBeenCalled()
    expect(container.innerHTML).toBe(html)
    expect(Object.values(readDeclared(cache.prefix))).toEqual(['25%'])
    warn.mockRestore()
  })
})
