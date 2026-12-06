import { fillLinearStops, fromCss, toCss } from './easingCss'

describe('toCss', () => {
  it('writes hold as steps(1, end)', () => {
    expect(toCss({ kind: 'hold' })).toBe('steps(1, end)')
  })

  it('writes a bezier with its x values clamped to 0..1 and its y values as they are', () => {
    expect(toCss({ kind: 'bezier', x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 })).toBe(
      'cubic-bezier(0.25, 0.1, 0.25, 1)'
    )
    expect(toCss({ kind: 'bezier', x1: -1, y1: -2, x2: 3, y2: 4 })).toBe(
      'cubic-bezier(0, -2, 1, 4)'
    )
  })

  it('writes steps in the jump-* form', () => {
    expect(toCss({ kind: 'steps', count: 4, position: 'jump-both' })).toBe('steps(4, jump-both)')
  })

  it('writes the points of a linear easing as percentages without float noise', () => {
    expect(
      toCss({
        kind: 'linear',
        points: [
          { value: 0, at: 0 },
          { value: 1.2, at: 0.07 },
          { value: 1, at: 1 },
        ],
      })
    ).toBe('linear(0 0%, 1.2 7%, 1 100%)')
  })

  it('samples a physics easing into a linear() ramp from 0% to 100%', () => {
    const css = toCss({ kind: 'spring', stiffness: 100, damping: 15, mass: 1 })
    expect(css.startsWith('linear(0 0%, ')).toBe(true)
    expect(css.endsWith(', 1 100%)')).toBe(true)
  })
})

describe('fromCss', () => {
  it('reads every keyword', () => {
    expect(fromCss('linear')).toEqual({ kind: 'bezier', x1: 0, y1: 0, x2: 1, y2: 1 })
    expect(fromCss('ease')).toEqual({ kind: 'bezier', x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 })
    expect(fromCss('ease-in')).toEqual({ kind: 'bezier', x1: 0.42, y1: 0, x2: 1, y2: 1 })
    expect(fromCss('ease-out')).toEqual({ kind: 'bezier', x1: 0, y1: 0, x2: 0.58, y2: 1 })
    expect(fromCss('ease-in-out')).toEqual({ kind: 'bezier', x1: 0.42, y1: 0, x2: 0.58, y2: 1 })
    expect(fromCss('step-start')).toEqual({ kind: 'steps', count: 1, position: 'jump-start' })
    expect(fromCss('step-end')).toEqual({ kind: 'hold' })
  })

  it('gives a keyword a copy, so changing it changes no other read', () => {
    const first = fromCss('ease')
    Object.assign(first as object, { x1: 9 })
    expect(fromCss('ease')).toEqual({ kind: 'bezier', x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 })
  })

  it('ignores the space around the text', () => {
    expect(fromCss('  ease-in  ')).toEqual(fromCss('ease-in'))
  })

  it('reads a bezier whose progress leaves the unit range', () => {
    expect(fromCss('cubic-bezier(0.1, -2, 0.9, 3)')).toEqual({
      kind: 'bezier',
      x1: 0.1,
      y1: -2,
      x2: 0.9,
      y2: 3,
    })
  })

  it('refuses a bezier whose input leaves 0..1, that is not four numbers, or is not finite', () => {
    expect(fromCss('cubic-bezier(-0.1, 0, 0.9, 1)')).toBeUndefined()
    expect(fromCss('cubic-bezier(0, 0, 1.1, 1)')).toBeUndefined()
    expect(fromCss('cubic-bezier(0, 0, 1)')).toBeUndefined()
    expect(fromCss('cubic-bezier(0, 0, 1, 1, 1)')).toBeUndefined()
    expect(fromCss('cubic-bezier(0, a, 1, 1)')).toBeUndefined()
  })

  it('reads a missing number as 0, the way the reference does', () => {
    expect(fromCss('cubic-bezier(0, 0, 1, )')).toEqual({
      kind: 'bezier',
      x1: 0,
      y1: 0,
      x2: 1,
      y2: 0,
    })
  })

  it('reads steps at every jump position and both older spellings', () => {
    expect(fromCss('steps(4)')).toEqual({ kind: 'steps', count: 4, position: 'jump-end' })
    expect(fromCss('steps(3, start)')).toEqual({ kind: 'steps', count: 3, position: 'jump-start' })
    expect(fromCss('steps(3, end)')).toEqual({ kind: 'steps', count: 3, position: 'jump-end' })
    expect(fromCss('steps(5, jump-both)')).toEqual({
      kind: 'steps',
      count: 5,
      position: 'jump-both',
    })
    expect(fromCss('steps(5, jump-none)')).toEqual({
      kind: 'steps',
      count: 5,
      position: 'jump-none',
    })
  })

  it('reads a single end step as hold', () => {
    expect(fromCss('steps(1, jump-end)')).toEqual({ kind: 'hold' })
    expect(fromCss('steps(1)')).toEqual({ kind: 'hold' })
  })

  it('refuses steps with no jumps, a fractional count, or an unknown or extra argument', () => {
    expect(fromCss('steps(1, jump-none)')).toBeUndefined()
    expect(fromCss('steps(0)')).toBeUndefined()
    expect(fromCss('steps(2.5)')).toBeUndefined()
    expect(fromCss('steps(a)')).toBeUndefined()
    expect(fromCss('steps(3, sideways)')).toBeUndefined()
    expect(fromCss('steps(3, jump-end, please)')).toBeUndefined()
    expect(fromCss('steps(constructor)')).toBeUndefined()
  })

  it('reads a ramp, filling the inputs it was not given', () => {
    expect(fromCss('linear(0, 0.25 75%, 1)')).toEqual({
      kind: 'linear',
      points: [
        { value: 0, at: 0 },
        { value: 0.25, at: 0.75 },
        { value: 1, at: 1 },
      ],
    })
  })

  it('reads two percentages as two points with the same value', () => {
    expect(fromCss('linear(0, 1 20% 80%, 0)')).toEqual({
      kind: 'linear',
      points: [
        { value: 0, at: 0 },
        { value: 1, at: 0.2 },
        { value: 1, at: 0.8 },
        { value: 0, at: 1 },
      ],
    })
  })

  it('reads numbers with a sign, a point or an exponent', () => {
    expect(fromCss('linear(+0, -.5 50%, 1e0)')).toEqual({
      kind: 'linear',
      points: [
        { value: 0, at: 0 },
        { value: -0.5, at: 0.5 },
        { value: 1, at: 1 },
      ],
    })
  })

  it('refuses a ramp of fewer than two stops, an empty stop, a stop that is not a number, or a bad input', () => {
    expect(fromCss('linear(0)')).toBeUndefined()
    expect(fromCss('linear(0,, 1)')).toBeUndefined()
    expect(fromCss('linear(x, 1)')).toBeUndefined()
    expect(fromCss('linear(0, 1 50px)')).toBeUndefined()
    expect(fromCss('linear(0, 1 10% 20% 30%)')).toBeUndefined()
  })

  it('is undefined for text that is not an easing', () => {
    expect(fromCss('wobble(3)')).toBeUndefined()
    expect(fromCss('')).toBeUndefined()
    expect(fromCss('steps(3')).toBeUndefined()
    expect(fromCss('toString')).toBeUndefined()
  })
})

describe('fillLinearStops', () => {
  it('defaults the ends to 0 and 1 and spreads a run of gaps evenly', () => {
    expect(
      fillLinearStops([{ value: 0 }, { value: 1 }, { value: 2 }, { value: 3 }, { value: 4 }])
    ).toEqual([
      { value: 0, at: 0 },
      { value: 1, at: 0.25 },
      { value: 2, at: 0.5 },
      { value: 3, at: 0.75 },
      { value: 4, at: 1 },
    ])
  })

  it('raises an input to the highest one before it', () => {
    expect(
      fillLinearStops([{ value: 0, at: 0.5 }, { value: 1, at: 0.2 }, { value: 2 }])?.map(
        (point) => point.at
      )
    ).toEqual([0.5, 0.5, 1])
  })

  it('spreads a gap between the inputs that bracket it', () => {
    expect(
      fillLinearStops([
        { value: 0 },
        { value: 1 },
        { value: 2, at: 0.5 },
        { value: 3 },
        { value: 4 },
      ])?.map((point) => point.at)
    ).toEqual([0, 0.25, 0.5, 0.75, 1])
  })

  it('is undefined for fewer than two stops', () => {
    expect(fillLinearStops([{ value: 0 }])).toBeUndefined()
  })
})
