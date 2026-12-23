// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { evaluate } from './evaluate'
import { useLayoutTransition, type NativeLayoutTransitionOptions } from './nativeLayout'

/** A layout transition of the library that records the calls of its chain. */
const calls = vi.hoisted(() => [] as { name: string; value: unknown }[])

vi.mock('react-native-reanimated', () => {
  const builder = () => {
    const made = {
      duration(value: number) {
        calls.push({ name: 'duration', value })
        return made
      },
      easing(value: unknown) {
        calls.push({ name: 'easing', value })
        return made
      },
      delay(value: number) {
        calls.push({ name: 'delay', value })
        return made
      },
    }
    return made
  }
  return { LinearTransition: { duration: (value: number) => builder().duration(value) } }
})

beforeEach(() => {
  calls.length = 0
})

const MARK = Symbol.for('umber-style.layout-transition')

const render = (options: NativeLayoutTransitionOptions) =>
  renderHook((given) => useLayoutTransition(given), { initialProps: options })

const readEasing = () =>
  calls.find((call) => call.name === 'easing')!.value as (t: number) => number

describe('useLayoutTransition', () => {
  it('gives the builder the duration and the curve of ease, with no delay, and marks it', () => {
    const { result } = render({ duration: 200 })
    expect(calls.map((call) => call.name)).toEqual(['duration', 'easing'])
    expect(calls[0].value).toBe(200)
    const easing = readEasing()
    expect([easing(0), easing(1)]).toEqual([0, 1])
    expect(easing(0.5)).toBe(evaluate('ease', 0.5))
    expect(MARK in result.current.layout).toBe(true)
  })

  it('gives it the delay and the easing that are given', () => {
    render({ duration: 300, delay: 50, easing: 'linear' })
    expect(calls.map((call) => call.name)).toEqual(['duration', 'easing', 'delay'])
    expect(calls[2].value).toBe(50)
    expect(readEasing()(0.25)).toBeCloseTo(0.25)
  })

  it('is made of the options of the first render, and is the same object after', () => {
    const { result, rerender } = render({ duration: 200 })
    const first = result.current
    rerender({ duration: 900 })
    expect(result.current).toBe(first)
    expect(calls.filter((call) => call.name === 'duration')).toHaveLength(1)
  })
})
