import { expectTypeOf } from 'vitest'
import type { SharedDeg, SharedEm, SharedMs, SharedPx, SharedS, SharedTurn } from './sharedStyle'
import { deg, em, ms, px, rem, s, turn } from './units'

describe.each([
  ['px', px, 'px'],
  ['rem', rem, 'rem'],
  ['ms', ms, 'ms'],
  ['em', em, 'em'],
  ['s', s, 's'],
  ['deg', deg, 'deg'],
  ['turn', turn, 'turn'],
] as const)('%s', (name, write, unit) => {
  it('writes a number with its unit', () => {
    expect(write(14)).toBe(`14${unit}`)
    expect(write(1.5)).toBe(`1.5${unit}`)
    expect(write(-2)).toBe(`-2${unit}`)
    expect(write(0)).toBe(`0${unit}`)
  })

  it('writes several numbers as an array in order', () => {
    expect(write(0.5, 1, 2)).toEqual([`0.5${unit}`, `1${unit}`, `2${unit}`])
    expect(write(0, 4)).toEqual([`0${unit}`, `4${unit}`])
    expect(write(...([] as number[]))).toEqual([])
    expect(write(...[3])).toBe(`3${unit}`)
  })

  it('throws a TypeError for a value that is not a number, whichever its place', () => {
    expect(() => write('1' as never)).toThrow(
      new TypeError(`${name}(): a value must be a number, got string`)
    )
    expect(() => (write as (...values: unknown[]) => unknown)(1, 'x')).toThrow(TypeError)
  })

  it('throws a RangeError for a value that is not finite, whichever its place', () => {
    expect(() => write(Number.NaN)).toThrow(
      new RangeError(`${name}(): a value must be finite, got NaN`)
    )
    expect(() => write(1, Infinity)).toThrow(RangeError)
  })
})

describe('the types of the helpers', () => {
  it('give each unit its own type, one value or a tuple of them', () => {
    expectTypeOf(px(4)).toEqualTypeOf<SharedPx>()
    expectTypeOf(ms(200)).toEqualTypeOf<SharedMs>()
    expectTypeOf(s(0.2)).toEqualTypeOf<SharedS>()
    expectTypeOf(em(-0.05)).toEqualTypeOf<SharedEm>()
    expectTypeOf(em(1, 2)).toEqualTypeOf<[SharedEm, SharedEm]>()
    expectTypeOf(deg(45)).toEqualTypeOf<SharedDeg>()
    expectTypeOf(turn(0.25)).toEqualTypeOf<SharedTurn>()
    expectTypeOf(s(1, 2)).toEqualTypeOf<[SharedS, SharedS]>()
    expectTypeOf(deg(1, 2, 3)).toEqualTypeOf<[SharedDeg, SharedDeg, SharedDeg]>()
    expectTypeOf(turn(...([] as number[]))).toEqualTypeOf<SharedTurn | SharedTurn[]>()
    expectTypeOf<SharedS>().not.toEqualTypeOf<SharedMs>()
    expectTypeOf<SharedDeg>().not.toEqualTypeOf<SharedTurn>()
  })
})
