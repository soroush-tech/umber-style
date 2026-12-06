import { readFileSync } from 'node:fs'
import type { Timing } from './timing'
import { progressAt } from './timing'

interface Reading {
  t: number
  progress: number | null
  iteration: number | 'infinite' | null
}

interface TimingCase {
  name: string
  timing: Omit<Timing, 'iterations'> & { iterations: number | 'infinite' }
  readings: Reading[]
}

const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/timing.json', import.meta.url), 'utf8')
) as { cases: TimingCase[] }

const toNumber = (value: number | 'infinite'): number => (value === 'infinite' ? Infinity : value)

/**
 * Whether two readings are the same instant seen from either side of an iteration boundary: the end
 * of one iteration and the start of the next are `(n, 1)` and `(n + 1, 0)` at once, and Chrome's
 * own arithmetic lands on either side (an endless 400 ms effect reads 0.9999999999999996 at 1200 ms,
 * because 1.2 seconds is not exact in binary). Only a pair that is itself at a boundary is forgiven,
 * and by one iteration.
 */
function isSameInstant(want: [number, number], got: [number, number]): boolean {
  const isAtEdge = (progress: number): boolean => progress < 1e-9 || progress > 1 - 1e-9
  return isAtEdge(want[1]) && isAtEdge(got[1]) && Math.abs(want[0] - got[0]) <= 1
}

describe('timing.json: what Chrome reported', () => {
  it('has the 20 cases at 20 times each', () => {
    expect(fixture.cases).toHaveLength(20)
    expect(fixture.cases.every((one) => one.readings.length === 20)).toBe(true)
  })

  it('is matched by progressAt at every reading', () => {
    const misses: string[] = []
    for (const { name, timing, readings } of fixture.cases) {
      const given: Timing = { ...timing, iterations: toNumber(timing.iterations) }
      for (const reading of readings) {
        const got = progressAt(given, reading.t)
        if (reading.progress === null || reading.iteration === null) {
          if (got !== undefined) {
            misses.push(`${name} at ${reading.t}: want none, got ${JSON.stringify(got)}`)
          }
          continue
        }
        const want: [number, number] = [toNumber(reading.iteration), reading.progress]
        const gotPair: [number, number] | undefined = got && [got.iteration, got.progress]
        const isExact =
          gotPair !== undefined &&
          Math.abs(want[1] - gotPair[1]) < 1e-9 &&
          (want[0] === gotPair[0] || Math.abs(want[0] - gotPair[0]) < 1e-9)
        if (!isExact && !(gotPair !== undefined && isSameInstant(want, gotPair))) {
          misses.push(`${name} at ${reading.t}: want ${want}, got ${gotPair}`)
        }
      }
    }
    expect(misses).toEqual([])
  })
})
