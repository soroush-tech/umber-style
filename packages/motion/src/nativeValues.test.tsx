// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { evaluate } from './evaluate'
import { useAnimate, useMotionValue, useSpringValue, useTransformValue } from './nativeValues'

// A stand-in for the animation library: a shared value is a box that a hook keeps, an animation is a
// description of what it was asked to do, and a reaction is kept so that a test can run it.
const fake = vi.hoisted(() => ({
  reactions: [] as { prepare: () => unknown; react: (...args: never[]) => void }[],
  cancelled: [] as unknown[],
  callbacks: [] as ((isFinished: boolean) => void)[],
}))

vi.mock('react-native-reanimated', async () => {
  const { useState } = await import('react')
  return {
    useSharedValue: (initial: unknown) =>
      useState(() => ({ value: initial, get: () => initial }))[0],
    useAnimatedReaction: (prepare: () => unknown, react: (...args: never[]) => void) => {
      fake.reactions.push({ prepare, react })
    },
    useDerivedValue: (compute: () => unknown) => ({ value: compute() }),
    withSpring: (to: number, config: unknown) => ({ spring: to, config }),
    withTiming: (to: number, config: unknown, callback: (isFinished: boolean) => void) => {
      fake.callbacks.push(callback)
      return { timing: to, config }
    },
    withDelay: (delay: number, animation: unknown) => ({ delay, animation }),
    cancelAnimation: (value: unknown) => {
      fake.cancelled.push(value)
    },
  }
})
vi.mock('react-native-worklets', () => ({
  scheduleOnRN: (callback: (...args: unknown[]) => void, ...args: unknown[]) => callback(...args),
}))

beforeEach(() => {
  fake.reactions.length = 0
  fake.cancelled.length = 0
  fake.callbacks.length = 0
})

describe('useMotionValue', () => {
  it('is a shared value made once, from a number or a percentage', () => {
    const { result, rerender } = renderHook(({ initial }) => useMotionValue(initial as number), {
      initialProps: { initial: 3 },
    })
    const first = result.current
    rerender({ initial: 9 })
    expect(result.current).toBe(first)
    expect(first.value).toBe(3)
    expect(renderHook(() => useMotionValue('50%')).result.current.value).toBe('50%')
  })
})

describe('useSpringValue', () => {
  it('starts at the source and springs to it with the physics it was given when it changes', () => {
    const source = renderHook(() => useMotionValue(0.5)).result.current
    const { result } = renderHook(() =>
      useSpringValue(source, { stiffness: 220, damping: 26, mass: 1 })
    )
    expect(result.current.value).toBe(0.5)
    const { prepare, react } = fake.reactions.at(-1)!
    source.value = 2
    expect(prepare()).toBe(2)
    react(2 as never)
    expect(result.current.value).toEqual({
      spring: 2,
      config: { stiffness: 220, damping: 26, mass: 1 },
    })
  })

  it('reads its source in the first render only', () => {
    const source = renderHook(() => useMotionValue(0.5)).result.current
    const get = vi.spyOn(source, 'get')
    const { result, rerender } = renderHook(() =>
      useSpringValue(source, { stiffness: 220, damping: 26, mass: 1 })
    )
    const first = result.current
    rerender()
    expect(get).toHaveBeenCalledTimes(1)
    expect(result.current).toBe(first)
  })

  it('throws a RangeError for physics that do not make a spring, before it calls a hook', () => {
    const source = renderHook(() => useMotionValue(0)).result.current
    const bad = [
      { stiffness: 0, damping: 1, mass: 1 },
      { stiffness: 1, damping: -1, mass: 1 },
      { stiffness: 1, damping: 1, mass: 0 },
      { stiffness: Number.NaN, damping: 1, mass: 1 },
      { stiffness: 1, damping: Number.NaN, mass: 1 },
      { stiffness: 1, damping: 1, mass: Number.NaN },
    ]
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const options of bad) {
      expect(() => renderHook(() => useSpringValue(source, options))).toThrow(RangeError)
    }
    expect(fake.reactions).toHaveLength(0)
  })
})

describe('useTransformValue', () => {
  it('is a value worked out by compute, which runs on the UI thread', () => {
    const { result } = renderHook(() => useTransformValue(() => 6 * 7))
    expect(result.current.value).toBe(42)
  })
})

describe('useAnimate', () => {
  it('runs a value to a target along the curve of the web, and finishes when the library says so', async () => {
    const { result } = renderHook(() => useAnimate())
    const value = renderHook(() => useMotionValue(0)).result.current
    const controls = result.current(value, 10, { duration: 300, easing: 'ease-in-out' })
    const run = value.value as unknown as {
      timing: number
      config: { duration: number; easing: (t: number) => number }
    }
    expect(run.timing).toBe(10)
    expect(run.config.duration).toBe(300)
    expect(Math.abs(run.config.easing(0.3) - evaluate('ease-in-out', 0.3))).toBeLessThan(0.01)
    let isFinished = false
    void controls.finished.then(() => {
      isFinished = true
    })
    await Promise.resolve()
    expect(isFinished).toBe(false)
    fake.callbacks[0](true)
    await controls.finished
    expect(isFinished).toBe(true)
  })

  it('waits for the delay, and is linear without an easing', () => {
    const { result } = renderHook(() => useAnimate())
    const value = renderHook(() => useMotionValue(0)).result.current
    result.current(value, 1, { duration: 100, delay: 40 })
    const { delay, animation } = value.value as unknown as {
      delay: number
      animation: { config: { easing: (t: number) => number } }
    }
    expect(delay).toBe(40)
    expect(animation.config.easing(0.25)).toBeCloseTo(0.25, 10)
  })

  it('stops an animation with stop(), and every one that is running when the component unmounts', () => {
    const { result, unmount } = renderHook(() => useAnimate())
    const first = renderHook(() => useMotionValue(0)).result.current
    const second = renderHook(() => useMotionValue(0)).result.current
    const controls = result.current(first, 1, { duration: 100 })
    controls.stop()
    expect(fake.cancelled).toEqual([first])
    act(() => fake.callbacks[0](false))
    result.current(second, 1, { duration: 100 })
    unmount()
    expect(fake.cancelled).toEqual([first, second])
  })

  it('is the same function for the life of the component', () => {
    const { result, rerender } = renderHook(() => useAnimate())
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })
})
