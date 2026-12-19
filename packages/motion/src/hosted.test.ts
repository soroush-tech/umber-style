// @vitest-environment jsdom
import { createCache } from '@umber-style/core'
import { createHostedValue, createScopedAnimate, TOGGLE_OFF_PROPS, TOGGLE_ON_PROPS } from './hosted'
import { startManualClock, type ManualClock } from './frame'
import { springValue } from './springValue'
import { styleValue, VALUE_HOST, type HostedValueOptions, type ValueHost } from './styleValue'
import { transformValue } from './derivedValue'

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  vi.unstubAllGlobals()
  document.head.innerHTML = ''
})

/** The declarations of the rules of the values of `prefix`, as the browser holds them. */
const readValueRules = (prefix: string) =>
  [
    ...((
      document.head.querySelector(`style[data-style="${prefix}-values"]`) as HTMLStyleElement | null
    )?.sheet?.cssRules ?? []),
  ].map((rule) => rule.cssText.replaceAll(/\s+/g, ''))

/** Lets the microtasks that follow an unmount run. */
const settle = () => Promise.resolve()

describe('a value with a host', () => {
  it('is named by the host, declares nothing when made, and declares its rule when mounted', () => {
    const cache = createCache({ prefix: 'ho1' })
    const host: ValueHost = { name: '--ho1-value-fixed' }
    const value = styleValue(7, { cache, [VALUE_HOST]: host } as HostedValueOptions)
    expect(String(value)).toBe('var(--ho1-value-fixed, 7)')
    expect(readValueRules('ho1')).toEqual([])
    const unmount = (host.mount as () => () => void)()
    expect(readValueRules('ho1')).toEqual(['@layerho1-theme{:root{--ho1-value-fixed:7;}}'])
    cache.css({ left: value })
    value.set(9)
    expect(readValueRules('ho1')).toEqual(['@layerho1-theme{:root{--ho1-value-fixed:9;}}'])
    unmount()
    expect(readValueRules('ho1')).toEqual([])
    value.set(11)
    const again = (host.mount as () => () => void)()
    expect(readValueRules('ho1')).toEqual(['@layerho1-theme{:root{--ho1-value-fixed:11;}}'])
    again()
  })

  it('does not take a name from the counter, so the values of the engine keep their numbers', () => {
    const cache = createCache({ prefix: 'ho2' })
    const before = String(styleValue(0, { cache }))
    styleValue(0, { cache, [VALUE_HOST]: { name: '--ho2-value-x' } } as HostedValueOptions)
    const after = String(styleValue(0, { cache }))
    const number = (text: string) => Number.parseInt(/value-m([0-9a-z]+)/.exec(text)![1], 36)
    expect(number(after)).toBe(number(before) + 1)
  })

  it('mounts nothing after it is destroyed, and removes its rule once when destroyed while mounted', () => {
    const cache = createCache({ prefix: 'ho3' })
    const host: ValueHost = { name: '--ho3-value-a' }
    const value = styleValue(1, { cache, [VALUE_HOST]: host } as HostedValueOptions)
    const unmount = (host.mount as () => () => void)()
    value.destroy()
    expect(readValueRules('ho3')).toEqual([])
    unmount()
    value.destroy()
    expect((host.mount as () => () => void)()()).toBeUndefined()
    expect(readValueRules('ho3')).toEqual([])
  })

  it('has no mount where it has no cache: a server with no document keeps the first number', () => {
    vi.stubGlobal('document', undefined)
    const host: ValueHost = { name: '--ho4-value-a' }
    const value = styleValue(3, { [VALUE_HOST]: host } as HostedValueOptions)
    expect(host.mount).toBeUndefined()
    expect(String(value)).toBe('var(--ho4-value-a, 3)')
  })
})

describe('createHostedValue', () => {
  it('makes the value with the cache, the name and the options, and the rule follows the mount', () => {
    const cache = createCache({ prefix: 'ho5' })
    const hosted = createHostedValue(cache, '--ho5-value-q', { unit: 'px' }, (own) =>
      styleValue(4, own)
    )
    expect(String(hosted.value)).toBe('var(--ho5-value-q, 4px)')
    expect(readValueRules('ho5')).toEqual([])
    const unmount = hosted.mount()
    expect(readValueRules('ho5')).toEqual(['@layerho5-theme{:root{--ho5-value-q:4px;}}'])
    unmount()
    expect(readValueRules('ho5')).toEqual([])
  })

  it('destroys the value after an unmount, in a microtask, unless a mount came first (strict mode)', async () => {
    const cache = createCache({ prefix: 'ho6' })
    const kept = createHostedValue(cache, '--ho6-value-a', undefined, (own) => styleValue(0, own))
    const first = kept.mount()
    first()
    const second = kept.mount()
    await settle()
    cache.css({ left: kept.value })
    kept.value.set(5)
    expect(kept.value.get()).toBe(5)
    expect(readValueRules('ho6')).toEqual(['@layerho6-theme{:root{--ho6-value-a:5;}}'])
    second()
    await settle()
    kept.value.set(6)
    expect(kept.value.get()).toBe(5)
    expect(readValueRules('ho6')).toEqual([])
  })

  it('hosts a spring value and a derived value, whose options pass through', async () => {
    const cache = createCache({ prefix: 'ho7' })
    const source = styleValue(2, { cache })
    const spring = createHostedValue(cache, '--ho7-value-s', undefined, (own) =>
      springValue(source, { stiffness: 100, damping: 10, mass: 1, ...own })
    )
    const derived = createHostedValue(cache, '--ho7-value-d', undefined, (own) =>
      transformValue(() => source.get() * 2, own)
    )
    expect(String(spring.value)).toBe('var(--ho7-value-s, 2)')
    expect(String(derived.value)).toBe('var(--ho7-value-d, 4)')
    const stopSpring = spring.mount()
    const stopDerived = derived.mount()
    expect(readValueRules('ho7')).toHaveLength(3)
    stopSpring()
    stopDerived()
    await settle()
    expect(readValueRules('ho7')).toHaveLength(1)
  })
})

describe('createScopedAnimate', () => {
  it('animates as animate does, forgets what finished, and stops what runs', async () => {
    const cache = createCache({ prefix: 'ho8' })
    const scoped = createScopedAnimate()
    const quick = styleValue(0, { cache })
    const slow = styleValue(0, { cache })
    const first = scoped.animate(quick, 10, { duration: 100 })
    scoped.animate(slow, 10, { duration: 1000 })
    for (let frames = 0; frames < 12; frames++) clock.advance(16)
    await first.finished
    expect(quick.get()).toBe(10)
    expect(slow.get()).toBeGreaterThan(0)
    scoped.stopAll()
    const stopped = slow.get()
    for (let frames = 0; frames < 10; frames++) clock.advance(16)
    expect(slow.get()).toBe(stopped)
    expect(stopped).toBeLessThan(10)
    scoped.stopAll()
  })
})

describe('the props of a toggle', () => {
  it('are data-on while on and none while off, and the same object every time', () => {
    expect(TOGGLE_ON_PROPS).toEqual({ 'data-on': '' })
    expect(TOGGLE_OFF_PROPS).toEqual({})
    expect(Object.isFrozen(TOGGLE_ON_PROPS)).toBe(true)
  })
})
