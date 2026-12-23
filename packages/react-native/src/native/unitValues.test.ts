import { afterEach, expectTypeOf, vi } from 'vitest'
import type { SharedEm } from '@umber-style/core'
import { configure } from '../index'
import { resetForTests } from '../testing'
import { deg, em, ms, px, rem, s, turn, warnAboutLateRemBase } from './unitValues'

const NODE_ENV = process.env.NODE_ENV

afterEach(() => {
  vi.restoreAllMocks()
  process.env.NODE_ENV = NODE_ENV
  resetForTests()
})

describe('px, rem and ms on React Native', () => {
  it('px is the number, and ms is the number of milliseconds', () => {
    expect(px(4)).toBe(4)
    expect(px(-0.5)).toBe(-0.5)
    expect(ms(200)).toBe(200)
    expect(ms(0)).toBe(0)
  })

  it('rem is the number of pixels, with the base of 16', () => {
    expect(rem(14)).toBe(224)
    expect(rem(1.5)).toBe(24)
    expect(rem(0)).toBe(0)
  })

  it('rem reads the remBase of configure', () => {
    configure({ remBase: 20 })
    expect(rem(14)).toBe(280)
  })

  it('give an array in order for several values, and nothing for none', () => {
    expect(px(0.5, 1, 2)).toEqual([0.5, 1, 2])
    expect(rem(0.5, 1)).toEqual([8, 16])
    expect(ms(100, 200)).toEqual([100, 200])
    expect(px(...([] as number[]))).toEqual([])
    expect(ms(...[3])).toBe(3)
  })

  it('throw for a value that is not a finite number, whichever its place', () => {
    for (const write of [px, rem, ms]) {
      const call = write as (...values: unknown[]) => unknown
      expect(() => call('1')).toThrow(TypeError)
      expect(() => call(1, 'x')).toThrow(TypeError)
      expect(() => call(Number.NaN)).toThrow(RangeError)
      expect(() => call(1, Infinity)).toThrow(RangeError)
    }
    expect(() => px('1' as never)).toThrow(
      '@umber-style/react-native: px(): a value must be a number, got string'
    )
  })

  it('are typed as a number for one value and a tuple of numbers for several', () => {
    expectTypeOf(px(4)).toEqualTypeOf<number>()
    expectTypeOf(rem(1, 2)).toEqualTypeOf<[number, number]>()
    expectTypeOf(ms(1, 2, 3)).toEqualTypeOf<[number, number, number]>()
    expectTypeOf(px(...([] as number[]))).toEqualTypeOf<number | number[]>()
  })
})

describe('s, deg and turn on React Native', () => {
  it('s is the number of milliseconds, as ms() is', () => {
    expect(s(0.2)).toBe(200)
    expect(s(2.02)).toBe(2020)
    expect(s(0.1 * 3)).toBe(300)
    expect(s(0)).toBe(0)
    expect(s(1)).toBe(ms(1000))
  })

  it('deg is the text of a rotation, and turn is written in degrees', () => {
    expect(deg(45)).toBe('45deg')
    expect(deg(-0.5)).toBe('-0.5deg')
    expect(turn(0.25)).toBe('90deg')
    expect(turn(1)).toBe('360deg')
    expect(turn(-0.5)).toBe('-180deg')
    expect(turn(0.1 / 3)).toBe('12deg')
    expect(turn(0)).toBe('0deg')
  })

  it('give an array in order for several values, and nothing for none', () => {
    expect(s(0.1, 0.2)).toEqual([100, 200])
    expect(deg(10, 20)).toEqual(['10deg', '20deg'])
    expect(turn(0.5, 1)).toEqual(['180deg', '360deg'])
    expect(turn(...([] as number[]))).toEqual([])
    expect(s(...[0.5])).toBe(500)
  })

  it('throw for a value that is not a finite number, whichever its place', () => {
    for (const write of [s, deg, turn]) {
      const call = write as (...values: unknown[]) => unknown
      expect(() => call('1')).toThrow(TypeError)
      expect(() => call(1, 'x')).toThrow(TypeError)
      expect(() => call(Number.NaN)).toThrow(RangeError)
      expect(() => call(1, Infinity)).toThrow(RangeError)
    }
    expect(() => turn('1' as never)).toThrow(
      '@umber-style/react-native: turn(): a value must be a number, got string'
    )
  })

  it('are typed as a number of milliseconds and as degrees text, one value or a tuple', () => {
    expectTypeOf(s(0.2)).toEqualTypeOf<number>()
    expectTypeOf(s(1, 2)).toEqualTypeOf<[number, number]>()
    expectTypeOf(deg(45)).toEqualTypeOf<`${number}deg`>()
    expectTypeOf(turn(0.25)).toEqualTypeOf<`${number}deg`>()
    expectTypeOf(turn(1, 2)).toEqualTypeOf<[`${number}deg`, `${number}deg`]>()
    expectTypeOf(deg(...([] as number[]))).toEqualTypeOf<`${number}deg` | `${number}deg`[]>()
  })
})

describe('the base that rem() used and configure sets', () => {
  it('warns once when configure sets another remBase than the first rem() call used', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    rem(1)
    configure({ remBase: 20 })
    warnAboutLateRemBase(24)
    expect(warn.mock.calls).toEqual([
      [
        '@umber-style/react-native: rem() ran with 16 before configure set remBase 20; configure before your theme loads',
      ],
    ])
  })

  it('says nothing when the base is the same, when configure gives none, or when rem() was not called', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    configure({ remBase: 20 })
    resetForTests()
    rem(1)
    configure({ remBase: undefined })
    resetForTests()
    rem(1)
    configure({ remBase: 16 })
    resetForTests()
    configure({ remBase: 20 })
    expect(warn).not.toHaveBeenCalled()
  })

  it('forgets the base at resetForTests, and says nothing in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    configure({ remBase: 20 })
    rem(1)
    resetForTests()
    rem(1)
    configure({ remBase: 24 })
    expect(warn).toHaveBeenCalledTimes(1)
    resetForTests()
    rem(1)
    process.env.NODE_ENV = 'production'
    configure({ remBase: 30 })
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

describe('em on React Native', () => {
  it('is the text of the web: a style here has no font size to read it against', () => {
    expect(em(-0.05)).toBe('-0.05em')
    expect(em(1, 1.5)).toEqual(['1em', '1.5em'])
    expectTypeOf(em(1)).toEqualTypeOf<SharedEm>()
    expectTypeOf(em(1, 2)).toEqualTypeOf<[SharedEm, SharedEm]>()
  })

  it('throws for a value that is not a finite number', () => {
    expect(() => em('1' as never)).toThrow(
      '@umber-style/react-native: em(): a value must be a number, got string'
    )
    expect(() => em(Infinity)).toThrow(RangeError)
  })
})
