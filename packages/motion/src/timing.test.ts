import { progressAt } from './timing'

describe('progressAt', () => {
  it('uses the defaults of the Web Animations model for an empty timing', () => {
    expect(progressAt({ duration: 1000 }, 250)).toEqual({
      iteration: 0,
      progress: 0.25,
      isBefore: false,
    })
  })

  it('does not apply outside the interval without a fill', () => {
    expect(progressAt({ duration: 1000 }, -1)).toBeUndefined()
    expect(progressAt({ duration: 1000, fill: 'auto' }, 1000)).toBeUndefined()
    expect(progressAt({ duration: 1000, fill: 'backwards' }, 1000)).toBeUndefined()
    expect(progressAt({ duration: 1000, fill: 'forwards' }, -1)).toBeUndefined()
  })

  it('holds the start before and the end after, with the fill that reaches there', () => {
    expect(progressAt({ duration: 1000, fill: 'both' }, -5)).toEqual({
      iteration: 0,
      progress: 0,
      isBefore: true,
    })
    expect(progressAt({ duration: 1000, fill: 'forwards' }, 1500)).toEqual({
      iteration: 0,
      progress: 1,
      isBefore: false,
    })
  })

  it('treats a time within a microsecond of the end as the end', () => {
    expect(progressAt({ duration: 300, fill: 'forwards' }, 299.99999999999983)?.progress).toBe(1)
  })

  it('reverses the odd iterations of an alternate direction', () => {
    const timing = { duration: 1000, iterations: 2, direction: 'alternate' } as const
    expect(progressAt(timing, 250)?.progress).toBe(0.25)
    expect(progressAt(timing, 1250)).toEqual({ iteration: 1, progress: 0.75, isBefore: false })
  })

  it('runs a reverse direction backwards and flags the end as approached from below', () => {
    const timing = { duration: 1000, direction: 'reverse', fill: 'both' } as const
    expect(progressAt(timing, 250)?.progress).toBe(0.75)
    expect(progressAt(timing, 2000)).toEqual({ iteration: 0, progress: 0, isBefore: true })
  })

  it('reads an endless effect by the iteration it is in', () => {
    expect(progressAt({ duration: 100, iterations: Infinity, iterationStart: 0.25 }, 250)).toEqual({
      iteration: 2,
      progress: 0.75,
      isBefore: false,
    })
  })

  it('reads an endless effect at the end of time as its last iteration, finished', () => {
    expect(progressAt({ duration: 100, iterations: Infinity, fill: 'forwards' }, Infinity)).toEqual(
      {
        iteration: Infinity,
        progress: 1,
        isBefore: false,
      }
    )
  })

  it('lands on the last iteration finished, not on one that never ran', () => {
    expect(progressAt({ duration: 100, iterations: 3, fill: 'forwards' }, 300)).toEqual({
      iteration: 2,
      progress: 1,
      isBefore: false,
    })
  })

  it('counts an effect with no duration as all end', () => {
    expect(progressAt({ fill: 'both' }, 0)).toEqual({ iteration: 0, progress: 1, isBefore: false })
    expect(progressAt({ fill: 'both', iterations: 3 }, -1)).toEqual({
      iteration: 0,
      progress: 0,
      isBefore: true,
    })
  })

  it('hands a boundary to the side a backwards clock is leaving', () => {
    expect(progressAt({ duration: 1000, playbackRate: -1 }, 0)).toBeUndefined()
    expect(progressAt({ duration: 1000, playbackRate: -1 }, 1000)?.progress).toBe(1)
  })

  it('takes a progress a rounding error from 0 after a backwards iteration as 0', () => {
    const timing = { duration: 3, direction: 'reverse', fill: 'forwards' } as const
    expect(progressAt(timing, 3 + 1e-12)?.progress).toBe(0)
  })

  it('reads an effect that cuts its interval short with a negative end delay', () => {
    expect(
      progressAt({ duration: 100, iterations: 2, endDelay: -100, fill: 'forwards' }, 100)
    ).toEqual({
      iteration: 1,
      progress: 0,
      isBefore: false,
    })
  })
})
