import { createCache, createMemorySheet } from '../cache'
import { createEngine, createLazyEngine } from './createEngine'
import type { EngineOptions } from '../types'

afterEach(() => {
  vi.restoreAllMocks()
})

/** An engine of `theme` over a memory sheet, with the development checks as `hasDevChecks` says. */
function setup<T extends object>(theme: T, options: EngineOptions = {}, hasDevChecks = true) {
  const cache = createCache({ prefix: 'd', sheet: createMemorySheet(), hasDevChecks })
  return createEngine(theme, { cache, ...options })
}

const LENGTH =
  'lengthKeys is deprecated and will be removed in 0.19; write lengths with px() and rem()'
const TIME = 'timeKeys is deprecated and will be removed in 0.19; write durations with ms()'

describe('lengthKeys and timeKeys', () => {
  it('are told about once for an options object, each by its name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const cache = createCache({ prefix: 'd', sheet: createMemorySheet(), hasDevChecks: true })
    const options = { cache, lengthKeys: ['space'], timeKeys: ['motion.duration'] }
    createEngine({ space: [0] }, options)
    createEngine({ space: [0] }, options)
    createEngine({ space: [0] }, { cache, lengthKeys: ['space'] })
    expect(warn.mock.calls).toEqual([[`[d] ${LENGTH}`], [`[d] ${TIME}`], [`[d] ${LENGTH}`]])
  })

  it('are told about for the lazy engine of configure as well', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const cache = createCache({ prefix: 'e', sheet: createMemorySheet(), hasDevChecks: true })
    createLazyEngine({ cache, timeKeys: [] })
    expect(warn.mock.calls).toEqual([[`[e] ${TIME}`]])
  })

  it('are not told about without the options, or without the checks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    setup({ space: [0] })
    setup({ space: [0] }, { lengthKeys: ['space'], timeKeys: ['motion.duration'] }, false)
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('a bare number under a length key or a time key', () => {
  it('is told about once for its path, pointing to px() or ms()', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = {
      space: [0, 4, 8],
      radii: { sm: 2 },
      motion: { duration: { fast: 150, none: 0 } },
    }
    const engine = setup(theme)
    engine.readThemeText(theme)
    expect(warn.mock.calls.map(([text]) => text)).toEqual([
      '[d] the number 4 at space[1] gets px from lengthKeys, which will be removed in 0.19; write px(4)',
      '[d] the number 8 at space[2] gets px from lengthKeys, which will be removed in 0.19; write px(8)',
      '[d] the number 2 at radii.sm gets px from lengthKeys, which will be removed in 0.19; write px(2)',
      '[d] the number 150 at motion.duration.fast gets ms from timeKeys, which will be removed in 0.19; write ms(150)',
      '[d] the number 0 at motion.duration.none gets ms from timeKeys, which will be removed in 0.19; write ms(0)',
    ])
  })

  it('is told about for the keys the options give, and the engine still writes the unit', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const theme = { gaps: { sm: 4 }, zIndex: { top: 10 } }
    const engine = setup(theme, { lengthKeys: ['gaps'] })
    expect(engine.readThemeText(theme).declarations).toContain('--d-gaps-sm:4px')
    expect(warn.mock.calls.map(([text]) => text)).toEqual([
      `[d] ${LENGTH}`,
      '[d] the number 4 at gaps.sm gets px from lengthKeys, which will be removed in 0.19; write px(4)',
    ])
  })

  it('gets no warning for a string with its unit, for a number elsewhere, or without the checks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const written = { space: ['0px', '4px'], motion: { duration: { fast: '150ms' } }, zIndex: 5 }
    setup(written).readThemeText(written)
    const bare = { space: [4], motion: { duration: { fast: 150 } } }
    setup(bare, {}, false).readThemeText(bare)
    expect(warn).not.toHaveBeenCalled()
  })
})
