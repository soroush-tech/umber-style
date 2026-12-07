import { snap } from './snap'

describe('snap', () => {
  it('rounds to a multiple of a step', () => {
    const toTen = snap(10)
    expect(toTen(24)).toBe(20)
    expect(toTen(26)).toBe(30)
    expect(toTen(-14)).toBe(-10)
  })

  it('rounds to the nearest point, the lower one in a tie', () => {
    const toPoint = snap([0, 50, 100])
    expect(toPoint(20)).toBe(0)
    expect(toPoint(30)).toBe(50)
    expect(toPoint(75)).toBe(50)
    expect(toPoint(90)).toBe(100)
    expect(toPoint(500)).toBe(100)
    expect(snap([100, 0])(50)).toBe(0)
    expect(snap([0, 100])(50)).toBe(0)
  })

  it('refuses a step that is not above 0 and no points', () => {
    expect(() => snap(0)).toThrow(RangeError)
    expect(() => snap(Number.NaN)).toThrow(RangeError)
    expect(() => snap(-5)).toThrow(RangeError)
    expect(() => snap([])).toThrow(RangeError)
  })
})
