import { formatTime } from './time'

describe('formatTime', () => {
  it('writes a number as milliseconds, zero included', () => {
    expect(formatTime(300)).toBe('300ms')
    expect(formatTime(0)).toBe('0ms')
    expect(formatTime(0.5)).toBe('0.5ms')
  })

  it('leaves a string as it is', () => {
    expect(formatTime('var(--duration)')).toBe('var(--duration)')
    expect(formatTime('1s')).toBe('1s')
  })
})
