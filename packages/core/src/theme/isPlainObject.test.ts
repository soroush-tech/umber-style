import { isPlainObject } from './isPlainObject'

describe('isPlainObject', () => {
  it('is true for an object made by a literal or with no prototype', () => {
    expect(isPlainObject({})).toBe(true)
    expect(isPlainObject({ a: 1 })).toBe(true)
    expect(isPlainObject(Object.create(null))).toBe(true)
  })

  it('is false for null, a primitive, an array, a function and a class instance', () => {
    class Box {}
    expect(isPlainObject(null)).toBe(false)
    expect(isPlainObject(undefined)).toBe(false)
    expect(isPlainObject('text')).toBe(false)
    expect(isPlainObject(1)).toBe(false)
    expect(isPlainObject([])).toBe(false)
    expect(isPlainObject(() => 1)).toBe(false)
    expect(isPlainObject(new Box())).toBe(false)
    expect(isPlainObject(new Date(0))).toBe(false)
  })
})
