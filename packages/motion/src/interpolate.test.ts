import { clamp, interpolate, mix, progress, wrap } from './interpolate'

describe('clamp', () => {
  it('holds a value between the ends', () => {
    expect(clamp(0, 10, 5)).toBe(5)
    expect(clamp(0, 10, -3)).toBe(0)
    expect(clamp(0, 10, 13)).toBe(10)
  })
})

describe('progress', () => {
  it('is how far a value is from the start towards the end', () => {
    expect(progress(0, 10, 5)).toBe(0.5)
    expect(progress(10, 20, 5)).toBe(-0.5)
    expect(progress(10, 0, 5)).toBe(0.5)
    expect(progress(0, 10, 15)).toBe(1.5)
  })

  it('is a step when the ends are equal', () => {
    expect(progress(5, 5, 3)).toBe(0)
    expect(progress(5, 5, 5)).toBe(1)
    expect(progress(5, 5, 9)).toBe(1)
  })
})

describe('wrap', () => {
  it('folds a value into [min, max)', () => {
    expect(wrap(0, 360, 370)).toBe(10)
    expect(wrap(0, 360, -10)).toBe(350)
    expect(wrap(0, 360, 360)).toBe(0)
    expect(wrap(-1, 1, 1.5)).toBe(-0.5)
    expect(wrap(0, 360, 90)).toBe(90)
  })
})

describe('mix', () => {
  it('mixes numbers linearly, and extrapolates outside 0..1', () => {
    expect(mix(0, 10, 0.25)).toBe(2.5)
    expect(mix(10, 0, 0.5)).toBe(5)
    expect(mix(0, 10, 2)).toBe(20)
    expect(mix(0, 10, -1)).toBe(-10)
  })

  it('mixes a length with one unit', () => {
    expect(mix('10px', '20px', 0.5)).toBe('15px')
    expect(mix('1.5em', '3.5em', 0.5)).toBe('2.5em')
    expect(mix('-10px', '10px', 0.5)).toBe('0px')
  })

  it('mixes percentages', () => {
    expect(mix('0%', '100%', 0.25)).toBe('25%')
  })

  it('mixes a list of numbers number by number', () => {
    expect(mix('0px 10px', '4px 20px', 0.5)).toBe('2px 15px')
    expect(mix('translate(0px, 10px) scale(1)', 'translate(10px, 0px) scale(2)', 0.5)).toBe(
      'translate(5px, 5px) scale(1.5)'
    )
  })

  it('drops the float noise a mix leaves', () => {
    expect(mix('0px', '1px', 0.1 + 0.2)).toBe('0.3px')
  })

  it('returns equal text without numbers as it is', () => {
    expect(mix('auto', 'auto', 0.5)).toBe('auto')
  })

  it('throws a TypeError when the text around the numbers differs, or a number meets a string', () => {
    expect(() => mix('10px', '20em', 0.5)).toThrow(TypeError)
    expect(() => mix('auto', '10px', 0.5)).toThrow(TypeError)
    expect(() => mix(1 as unknown as string, '10px', 0.5)).toThrow(
      'Cannot mix a number with a string'
    )
    expect(() => mix('10px', 1 as unknown as string, 0.5)).toThrow(TypeError)
  })

  describe('colours, in Oklab, written as rgb()', () => {
    it('is the colour at each end', () => {
      expect(mix('#ff0000', '#0000ff', 0)).toBe('rgb(255, 0, 0)')
      expect(mix('#ff0000', '#0000ff', 1)).toBe('rgb(0, 0, 255)')
    })

    it('puts the middle of black and white at 99, as the Oklab midpoint of lightness 0.5 does', () => {
      expect(mix('#000000', '#ffffff', 0.5)).toBe('rgb(99, 99, 99)')
      expect(mix('#000', '#FFF', 0.5)).toBe('rgb(99, 99, 99)')
    })

    it('reads rgb() with commas, with spaces, and with percentages', () => {
      expect(mix('rgb(10, 20, 30)', 'rgb(10, 20, 30)', 0.5)).toBe('rgb(10, 20, 30)')
      expect(mix('rgb(10 20 30)', 'rgb(10 20 30)', 0.5)).toBe('rgb(10, 20, 30)')
      expect(mix('rgb(100%, 0%, 0%)', 'rgb(100%, 0%, 0%)', 0.5)).toBe('rgb(255, 0, 0)')
    })

    it('reads hsl() in degrees', () => {
      expect(mix('hsl(240, 100%, 50%)', '#0000ff', 0.5)).toBe('rgb(0, 0, 255)')
      expect(mix('hsl(0deg 100% 50%)', '#ff0000', 0.5)).toBe('rgb(255, 0, 0)')
      expect(mix('hsl(120, 100%, 50%)', '#00ff00', 0.5)).toBe('rgb(0, 255, 0)')
      expect(mix('hsl(60, 100%, 50%)', '#ffff00', 0.5)).toBe('rgb(255, 255, 0)')
      expect(mix('hsl(0, 0%, 100%)', '#ffffff', 0.5)).toBe('rgb(255, 255, 255)')
    })

    it('writes a translucent result as rgba()', () => {
      expect(mix('#ff000080', '#ff000080', 0.5)).toBe('rgba(255, 0, 0, 0.502)')
      expect(mix('#f008', '#f008', 0.5)).toBe('rgba(255, 0, 0, 0.533)')
      expect(mix('rgba(255, 0, 0, 0.5)', 'rgb(255 0 0 / 50%)', 0.5)).toBe('rgba(255, 0, 0, 0.5)')
      expect(mix('hsla(0, 100%, 50%, 0.25)', '#ff0000', 0)).toBe('rgba(255, 0, 0, 0.25)')
    })

    it('mixes premultiplied by alpha, so a transparent end adds no colour of its own', () => {
      expect(mix('rgba(0, 0, 0, 0)', '#ffffff', 0.5)).toBe('rgba(255, 255, 255, 0.5)')
    })

    it('writes a fully transparent mix as transparent black', () => {
      expect(mix('rgba(1, 2, 3, 0)', 'rgba(4, 5, 6, 0)', 0.5)).toBe('rgba(0, 0, 0, 0)')
    })

    it('keeps the channels and the alpha in range when extrapolating', () => {
      expect(mix('#000000', '#ffffff', 5)).toBe('rgb(255, 255, 255)')
      expect(mix('#000000', '#ffffff', -5)).toBe('rgb(0, 0, 0)')
      expect(mix('rgba(0, 0, 0, 0)', '#ffffff', 2)).toBe('rgb(255, 255, 255)')
    })

    it('throws a TypeError for a colour it cannot read mixed with a colour', () => {
      expect(() => mix('rgb(a, b, c)', '#ffffff', 0.5)).toThrow(TypeError)
      expect(() => mix('rgb(1 2 3 4 5)', '#ffffff', 0.5)).toThrow(TypeError)
      expect(() => mix('#12', '#ffffff', 0.5)).toThrow(TypeError)
      expect(() => mix('rgb(1, 2, 3, x)', '#ffffff', 0.5)).toThrow(TypeError)
    })
  })
})

describe('interpolate', () => {
  it('maps a value between two stops, holding it at the ends by default', () => {
    const map = interpolate([0, 1], [0, 100])
    expect(map(0.5)).toBe(50)
    expect(map(2)).toBe(100)
    expect(map(-1)).toBe(0)
  })

  it('extrapolates past the ends when clamp is false', () => {
    const map = interpolate([0, 1], [0, 100], { clamp: false })
    expect(map(2)).toBe(200)
    expect(map(-1)).toBe(-100)
  })

  it('maps piecewise across more than two stops', () => {
    const map = interpolate([0, 50, 100], [0, 1, 0.5])
    expect(map(25)).toBe(0.5)
    expect(map(50)).toBe(1)
    expect(map(75)).toBe(0.75)
    expect(map(100)).toBe(0.5)
  })

  it('maps onto strings and colours', () => {
    expect(interpolate([0, 1], ['0px', '10px'])(0.3)).toBe('3px')
    expect(interpolate([0, 1], ['#000000', '#ffffff'])(0.5)).toBe('rgb(99, 99, 99)')
  })

  it('shapes the progress of each segment with a function, an easing or CSS text', () => {
    expect(interpolate([0, 1], [0, 100], { ease: (t) => t * t })(0.5)).toBe(25)
    expect(interpolate([0, 1], [0, 100], { ease: 'steps(4, jump-end)' })(0.3)).toBe(25)
    expect(interpolate([0, 1], [0, 100], { ease: { kind: 'hold' } })(0.5)).toBe(0)
  })

  it('leaves the extrapolation outside the segment unshaped', () => {
    expect(interpolate([0, 1], [0, 100], { clamp: false, ease: (t) => t * t })(2)).toBe(200)
  })

  it('reads a zero-width segment as a step', () => {
    expect(interpolate([0, 1, 1], [0, 10, 20])(1)).toBe(10)
    expect(interpolate([0, 1, 1], [0, 10, 20])(5)).toBe(20)
    expect(interpolate([0, 1, 1, 2], [0, 10, 20, 30])(1.5)).toBe(25)
  })

  it('throws a RangeError for ranges that do not pair up', () => {
    expect(() => interpolate([0], [1])).toThrow(RangeError)
    expect(() => interpolate([0, 1], [1, 2, 3])).toThrow(RangeError)
  })
})
