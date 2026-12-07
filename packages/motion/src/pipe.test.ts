import { pipe } from './pipe'

describe('pipe', () => {
  it('runs the functions from left to right', () => {
    const run = pipe(
      (value: number) => value + 1,
      (value) => value * 10,
      (value) => `${value}px`
    )
    expect(run(2)).toBe('30px')
  })

  it('returns its input when there is no function', () => {
    expect(pipe<number>()(4)).toBe(4)
  })
})
