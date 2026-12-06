import { formatExact, formatNumber, formatSampled } from './number'

describe('formatNumber', () => {
  it('writes negative zero as 0', () => {
    expect(formatNumber(-0)).toBe('0')
    expect(formatNumber(0)).toBe('0')
  })

  it('writes any other number as JavaScript does', () => {
    expect(formatNumber(1.5)).toBe('1.5')
    expect(formatNumber(-2)).toBe('-2')
    expect(formatNumber(1e-7)).toBe('1e-7')
  })
})

describe('formatExact', () => {
  it('drops the noise that scaling leaves', () => {
    expect(formatExact(0.07 * 100)).toBe('7')
    expect(formatExact(0.1 + 0.2)).toBe('0.3')
  })

  it('keeps every authored digit', () => {
    expect(formatExact(0.123456789012)).toBe('0.123456789012')
    expect(formatExact(-0)).toBe('0')
  })
})

describe('formatSampled', () => {
  it('rounds to 5 decimals', () => {
    expect(formatSampled(0.123456)).toBe('0.12346')
    expect(formatSampled(1 / 3)).toBe('0.33333')
  })

  it('rounds a tie towards positive infinity', () => {
    expect(formatSampled(0.000005)).toBe('0.00001')
    expect(formatSampled(-0.000005)).toBe('0')
    expect(formatSampled(0.5)).toBe('0.5')
  })

  it('writes a value that rounds to negative zero as 0', () => {
    expect(formatSampled(-0.000001)).toBe('0')
  })
})
