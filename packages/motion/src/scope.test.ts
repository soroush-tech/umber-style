// @vitest-environment jsdom
import { startManualClock, type ManualClock } from './frame'
import { registerCleanup, scope } from './scope'
import { styleValue } from './styleValue'
import { createCache } from '@umber-style/core'

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
})

describe('scope', () => {
  it('ends every cleanup, the last made first, and only once', () => {
    const order: string[] = []
    const stop = scope(() => {
      registerCleanup(() => order.push('a'))
      registerCleanup(() => order.push('b'))
    })
    expect(order).toEqual([])
    stop()
    stop()
    expect(order).toEqual(['b', 'a'])
  })

  it('ends the values made in it, and not those made outside', () => {
    const cache = createCache({ prefix: 'sc1' })
    const outside = styleValue(1, { cache })
    let inside = outside
    const stop = scope(() => {
      inside = styleValue(2, { cache })
    })
    stop()
    inside.set(5)
    outside.set(5)
    expect(inside.get()).toBe(2)
    expect(outside.get()).toBe(5)
  })

  it('makes a scope in a scope one cleanup of the outer one', () => {
    const calls: string[] = []
    const stopOuter = scope(() => {
      scope(() => {
        registerCleanup(() => calls.push('inner'))
      })
      registerCleanup(() => calls.push('outer'))
    })
    stopOuter()
    expect(calls).toEqual(['outer', 'inner'])
  })

  it('collects nothing from a callback that runs after the setup', () => {
    const calls: string[] = []
    let later = () => {}
    const stop = scope(() => {
      later = () => {
        registerCleanup(() => calls.push('late'))
      }
    })
    later()
    stop()
    expect(calls).toEqual([])
  })

  it('ends what it had made and throws again when the setup throws', () => {
    const calls: string[] = []
    expect(() =>
      scope(() => {
        registerCleanup(() => calls.push('made'))
        throw new Error('setup failed')
      })
    ).toThrow('setup failed')
    expect(calls).toEqual(['made'])
    expect(registerCleanup(() => undefined)).toBeTypeOf('function')
  })
})
