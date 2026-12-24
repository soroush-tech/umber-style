// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import {
  createConfiguration,
  readConfigurationUse,
  readSharedState,
} from '@umber-style/core/internal'
import { resetForTests } from '@umber-style/core/testing'
import { evaluate } from './evaluate'
import {
  useLayoutTransition,
  type NativeLayoutTransition,
  type NativeLayoutTransitionOptions,
  type NativeLayoutTransitionProps,
} from './nativeLayout'

// The library is not needed: a module that imports it fails this file.
vi.mock('react-native-reanimated', () => {
  throw new Error('react-native-reanimated was imported')
})

/** The timings a driver was asked for. */
const timings: { duration: number; easing: (t: number) => number; delay: number }[] = []

const driver = {
  layoutTransition(timing: (typeof timings)[number]) {
    timings.push(timing)
    return { made: timings.length }
  },
}

const MARK = Symbol.for('umber-style.layout-transition')

const render = (options: NativeLayoutTransitionOptions) =>
  renderHook((given) => useLayoutTransition(given), { initialProps: options })

beforeEach(() => {
  timings.length = 0
})

/** Gives `configure` of a default style the options, as a binding's does. */
const configure = (options: object) =>
  createConfiguration({ isBound: () => false, replace: () => {} }).set(options)

afterEach(() => {
  resetForTests()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

// First: the warning is made once for the program.
describe('useLayoutTransition with no driver configured', () => {
  it('says nothing where the animation is optional', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubEnv('NODE_ENV', 'development')
    expect(render({ duration: 200, isOptional: true }).result.current).toEqual({})
    expect(warn).not.toHaveBeenCalled()
  })

  it('gives no props, and warns once in development and not in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubEnv('NODE_ENV', 'production')
    expect(render({ duration: 200 }).result.current).toEqual({})
    expect(warn).not.toHaveBeenCalled()
    vi.stubEnv('NODE_ENV', 'development')
    render({ duration: 200 })
    render({ duration: 200 })
    expect(warn.mock.calls).toEqual([
      [
        "[umber-style] useLayoutTransition() does not animate: no animation driver is configured, so a size changes at once. With react-native-reanimated installed, import { animated } from '@umber-style/react-native/animated' and pass it: configure({ animated }) or createStyle(theme, { animated }).",
      ],
    ])
  })
})

describe('the type of layout', () => {
  it("is opaque, so that the declarations need no types of the animation library's", () => {
    type Layout = NativeLayoutTransitionProps['layout']
    expectTypeOf<Layout>().toEqualTypeOf<NativeLayoutTransition | undefined>()
    expectTypeOf<object>().not.toExtend<NativeLayoutTransition>()
  })
})

describe('the driver useLayoutTransition reads', () => {
  const configured = { layoutTransition: () => ({ from: 'configure' }) }
  const layoutNow = () => render({ duration: 200, isOptional: true }).result.current.layout

  it("is the animated of configure's options, ahead of the one createStyle noted", () => {
    readConfigurationUse().layoutDriver = driver
    configure({ animated: configured })
    expect(layoutNow()).toMatchObject({ from: 'configure' })
  })

  it('is the one createStyle noted where configure was given no animated', () => {
    readConfigurationUse().layoutDriver = driver
    configure({})
    expect(layoutNow()).toMatchObject({ made: 1 })
  })

  it('is none after resetForTests', () => {
    readConfigurationUse().layoutDriver = driver
    configure({ animated: configured })
    resetForTests()
    expect(layoutNow()).toBeUndefined()
  })
})

describe('useLayoutTransition with a driver', () => {
  beforeEach(() => {
    readConfigurationUse().layoutDriver = driver
  })

  it('asks it for the duration and the curve of ease, with no delay, and marks what it makes', () => {
    const { result } = render({ duration: 200 })
    expect(timings).toHaveLength(1)
    const [{ duration, easing, delay }] = timings
    expect([duration, delay]).toEqual([200, 0])
    expect([easing(0), easing(1)]).toEqual([0, 1])
    expect(easing(0.5)).toBe(evaluate('ease', 0.5))
    expect(result.current.layout).toMatchObject({ made: 1, [MARK]: true })
  })

  it('asks it for the delay and the easing that are given', () => {
    render({ duration: 300, delay: 50, easing: 'linear' })
    expect(timings[0].delay).toBe(50)
    expect(timings[0].easing(0.25)).toBeCloseTo(0.25)
  })

  it('is the same object while the options are, an easing object written again included', () => {
    const options = () => ({
      duration: 200,
      easing: { kind: 'bounce', bounces: 2, damping: 20, mass: 1 } as const,
    })
    const { result, rerender } = render(options())
    const first = result.current
    rerender(options())
    expect(result.current).toBe(first)
    expect(timings).toHaveLength(1)
  })

  it('follows a changed duration, easing or delay with a new transition', () => {
    const { result, rerender } = render({ duration: 200 })
    const seen = [result.current]
    for (const options of [
      { duration: 900 },
      { duration: 900, easing: 'linear' },
      { duration: 900, easing: 'linear', delay: 5 },
    ]) {
      rerender(options)
      seen.push(result.current)
    }
    expect(new Set(seen).size).toBe(4)
    expect(timings.map(({ duration, delay }) => [duration, delay])).toEqual([
      [200, 0],
      [900, 0],
      [900, 0],
      [900, 5],
    ])
    expect(timings[2].easing(0.25)).toBeCloseTo(0.25)
  })

  it('gives it under the name of prop, which it notes for the binding, and follows a changed one', () => {
    const names = () => readSharedState('motion.layout-transition-props@1', () => new Set<string>())
    const { result, rerender } = renderHook(
      (prop: string) => useLayoutTransition({ duration: 200, prop }),
      { initialProps: 'layoutTransition' }
    )
    expect(Object.keys(result.current)).toEqual(['layoutTransition'])
    expect(result.current.layoutTransition).toMatchObject({ made: 1, [MARK]: true })
    rerender('motion')
    expect(Object.keys(result.current)).toEqual(['motion'])
    render({ duration: 200 })
    expect([...names()]).toEqual(['layoutTransition', 'motion'])
  })

  it('names the prop in its type', () => {
    const options = { duration: 200, prop: 'layoutTransition' as const }
    const { result } = renderHook(() => useLayoutTransition(options))
    expectTypeOf(result.current).toEqualTypeOf<NativeLayoutTransitionProps<'layoutTransition'>>()
    expectTypeOf(result.current).not.toHaveProperty('layout')
    const plain = renderHook(() => useLayoutTransition({ duration: 200 })).result.current
    expectTypeOf(plain).toEqualTypeOf<NativeLayoutTransitionProps<'layout'>>()
  })

  it('marks what it makes as false where the animation is optional', () => {
    const { result } = render({ duration: 200, isOptional: true })
    expect(result.current.layout).toMatchObject({ [MARK]: false })
  })
})
