// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { readSharedState } from '@umber-style/core/internal'
import { evaluate } from './evaluate'
import { useLayoutTransition, type NativeLayoutTransitionOptions } from './nativeLayout'

// The library is not needed: a module that imports it fails this file.
vi.mock('react-native-reanimated', () => {
  throw new Error('react-native-reanimated was imported')
})

/** What the binding puts the configured driver in: read in a test, so that the hook makes it first. */
const readShared = () =>
  readSharedState('motion.layout-transition@1', (): { driver?: object } => ({}))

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

afterEach(() => {
  readShared().driver = undefined
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

// First: the warning is made once for the program.
describe('useLayoutTransition with no driver configured', () => {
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

describe('useLayoutTransition with a driver', () => {
  beforeEach(() => {
    readShared().driver = driver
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

  it('is made of the options of the first render, and is the same object after', () => {
    const { result, rerender } = render({ duration: 200 })
    const first = result.current
    rerender({ duration: 900 })
    expect(result.current).toBe(first)
    expect(timings).toHaveLength(1)
  })
})
