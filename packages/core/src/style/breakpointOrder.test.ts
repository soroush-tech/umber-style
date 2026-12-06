import { orderBreakpoints, readBreakpoint } from './breakpointOrder'
import { compileRules } from './serialize'

const min = (width: number) => `@media (min-width: ${width}px)`
const max = (width: number) => `@media (max-width: ${width}px)`

describe('readBreakpoint', () => {
  it.each([
    ['@media (min-width: 600px)', 'lower', 600],
    ['@media (width >= 600px)', 'lower', 600],
    ['@media (width > 600px)', 'lower', 600],
    ['@media (600px <= width)', 'lower', 600],
    ['@media (600px < width)', 'lower', 600],
    ['@media (min-inline-size: 600px)', 'lower', 600],
    ['@media (inline-size >= 600px)', 'lower', 600],
    ['@media (max-width: 600px)', 'upper', 600],
    ['@media (width <= 600px)', 'upper', 600],
    ['@media (width < 600px)', 'upper', 600],
    ['@media (600px >= width)', 'upper', 600],
    ['@media (600px > width)', 'upper', 600],
    ['@media (max-inline-size: 600px)', 'upper', 600],
    ['@media (inline-size <= 600px)', 'upper', 600],
    ['@media(min-width:600px)', 'lower', 600],
    ['@MEDIA (MIN-WIDTH: 600PX)', 'lower', 600],
    ['@media screen and (min-width: 600px)', 'lower', 600],
    ['@media all and (min-width: 600px)', 'lower', 600],
    ['@media (min-width: 40em)', 'lower', 640],
    ['@media (min-width: 40rem)', 'lower', 640],
    ['@media (min-width: 37.5em)', 'lower', 600],
    ['@media (min-width: .5em)', 'lower', 8],
    ['@container (min-width: 600px)', 'lower', 600],
    ['@container (width >= 600px)', 'lower', 600],
    ['@container (min-inline-size: 600px)', 'lower', 600],
    ['@container (inline-size >= 600px)', 'lower', 600],
    ['@container (max-width: 600px)', 'upper', 600],
    ['@container card (min-width: 600px)', 'lower', 600],
  ] as const)('reads %s as a %s bound of %s pixels', (key, bound, width) => {
    expect(readBreakpoint(key)).toMatchObject({ bound, width })
  })

  it('names the container in the group, and no name for a media query', () => {
    expect(readBreakpoint('@container card (min-width: 1px)')?.group).toBe('container card')
    expect(readBreakpoint('@container (min-width: 1px)')?.group).toBe('container')
    expect(readBreakpoint('@container Card (min-width: 1px)')?.group).toBe('container card')
    expect(readBreakpoint('@media (min-width: 1px)')?.group).toBe('media')
  })

  it.each([
    'color',
    '&:hover',
    '@supports (min-width: 600px)',
    '@mediax (min-width: 600px)',
    '@containers (min-width: 600px)',
    '@media',
    '@media print',
    '@media (min-width: 600px) and (max-width: 900px)',
    '@media (min-width: 600px), (max-width: 100px)',
    '@media screen and (min-width: 600px) and (orientation: portrait)',
    '@media print and (min-width: 600px)',
    '@media not all and (min-width: 600px)',
    '@media (600px <= width < 840px)',
    '@media (width = 600px)',
    '@media (min-width: calc(600px + 1px))',
    '@media (min-width: var(--w))',
    '@media (min-width: 600vw)',
    '@media (min-width: 600)',
    '@media (min-width: -600px)',
    '@media (min-height: 600px)',
    '@media (height >= 600px)',
    '@media (orientation: portrait)',
    '@media (prefers-reduced-motion: reduce)',
    '@media (min-width: 600px',
    '@media ((min-width: 600px))',
    '@container card',
    '@container (min-width: 600px) and (max-width: 900px)',
    '@container 1card (min-width: 600px)',
  ])('does not read %s', (key) => {
    expect(readBreakpoint(key)).toBeUndefined()
  })

  it('does not backtrack on hostile text', () => {
    const start = performance.now()
    readBreakpoint(`@media (min-width: ${'1'.repeat(50000)}x)`)
    readBreakpoint(`@media (width ${' '.repeat(50000)}x)`)
    readBreakpoint(`@media (${'1'.repeat(50000)} ${' '.repeat(50000)}x)`)
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe('orderBreakpoints', () => {
  it('writes the lower bounds ascending: the issue case', () => {
    expect(orderBreakpoints([min(1200), min(600), min(840), min(1600)])).toEqual([
      min(600),
      min(840),
      min(1200),
      min(1600),
    ])
  })

  it('writes the upper bounds descending', () => {
    expect(orderBreakpoints([max(600), max(1200), max(840)])).toEqual([
      max(1200),
      max(840),
      max(600),
    ])
  })

  it('orders the forms of one bound together, and em and rem as 16 pixels', () => {
    const keys = [
      '@media (min-width: 50em)',
      '@media (width >= 700px)',
      '@media (min-width: 30rem)',
    ]
    expect(orderBreakpoints(keys)).toEqual([keys[2], keys[1], keys[0]])
  })

  it('keeps every other key in its place', () => {
    const keys = [
      'color',
      min(900),
      '&:hover',
      min(300),
      '@media (prefers-reduced-motion: reduce)',
      max(300),
      min(600),
      'margin',
      max(900),
    ]
    expect(orderBreakpoints(keys)).toEqual([
      'color',
      min(300),
      '&:hover',
      min(600),
      '@media (prefers-reduced-motion: reduce)',
      max(900),
      min(900),
      'margin',
      max(300),
    ])
  })

  it('leaves a query of two conditions, a range, a calc() and a var() where they are', () => {
    const two = '@media (min-width: 900px) and (orientation: portrait)'
    const range = '@media (600px <= width < 840px)'
    const calc = '@media (min-width: calc(100px + 1px))'
    const variable = '@media (min-width: var(--w))'
    expect(
      orderBreakpoints([
        min(1200),
        two,
        range,
        calc,
        variable,
        min(600),
        '@media (min-width: 10vw)',
      ])
    ).toEqual([min(600), two, range, calc, variable, min(1200), '@media (min-width: 10vw)'])
  })

  it('orders a media query and a container query on their own, and a container by name', () => {
    const keys = [
      '@container card (min-width: 900px)',
      min(900),
      '@container (min-width: 900px)',
      '@container card (min-width: 300px)',
      min(300),
      '@container (min-width: 300px)',
      '@container side (min-width: 500px)',
    ]
    expect(orderBreakpoints(keys)).toEqual([
      '@container card (min-width: 300px)',
      min(300),
      '@container (min-width: 300px)',
      '@container card (min-width: 900px)',
      min(900),
      '@container (min-width: 900px)',
      '@container side (min-width: 500px)',
    ])
  })

  it('keeps blocks of one width in the order given', () => {
    const keys = ['@media (width >= 600px)', min(600), '@media (600px <= width)', min(300)]
    expect(orderBreakpoints(keys)).toEqual([min(300), keys[0], keys[1], keys[2]])
  })

  it('returns the same array when nothing moves', () => {
    const keys = [min(300), 'color', min(600), max(900), max(600)]
    expect(orderBreakpoints(keys)).toBe(keys)
    const alone = [min(300), max(600)]
    expect(orderBreakpoints(alone)).toBe(alone)
  })
})

describe('compileRules: the order of the breakpoint blocks', () => {
  it('writes the blocks of a class ascending, the widest last', () => {
    const rules = compileRules('.a', {
      [min(1200)]: { maxWidth: 1200 },
      [min(600)]: { maxWidth: 600 },
      [min(840)]: { maxWidth: 840 },
      [min(1600)]: { maxWidth: 1600 },
    })
    expect(rules).toEqual([
      `${min(600)}{.a{max-width:600px;}}`,
      `${min(840)}{.a{max-width:840px;}}`,
      `${min(1200)}{.a{max-width:1200px;}}`,
      `${min(1600)}{.a{max-width:1600px;}}`,
    ])
  })

  it('orders the blocks inside a nested selector block too', () => {
    const rules = compileRules('.a', {
      '&:hover': {
        [min(900)]: { gap: 9 },
        '@media (prefers-reduced-motion: reduce)': { gap: 1 },
        [min(300)]: { gap: 3 },
      },
    })
    expect(rules).toEqual([
      `${min(300)}{.a:hover{gap:3px;}}`,
      '@media (prefers-reduced-motion: reduce){.a:hover{gap:1px;}}',
      `${min(900)}{.a:hover{gap:9px;}}`,
    ])
  })
})
