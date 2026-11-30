import { asIs, val } from './tokenMarks'
import {
  MODES_KEY,
  isContainer,
  isModeName,
  readMark,
  readThemeModes,
  toCurrentMode,
  toModeEntries,
} from './tokenMode'

describe('readMark', () => {
  it('gives the mode of a marked array or plain object, and nothing for anything else', () => {
    expect(readMark(asIs({ a: 1 }))).toBe('asIs')
    expect(readMark(val([1, 2]))).toBe('val')
    expect(readMark({ a: 1 })).toBeUndefined()
    expect(readMark(5)).toBeUndefined()
    expect(readMark(null)).toBeUndefined()
    class Box {}
    expect(readMark(asIs(new Box()))).toBeUndefined()
  })
})

describe('the names of the modes', () => {
  it('reads the old names as the current ones, and the current ones as themselves', () => {
    expect(toCurrentMode('reference')).toBe('fallback')
    expect(toCurrentMode('inline')).toBe('val')
    expect(toCurrentMode('raw')).toBe('asIs')
    expect(toCurrentMode('variable')).toBe('variable')
    expect(toCurrentMode('asIs')).toBe('asIs')
  })

  it('tells a mode from anything else', () => {
    for (const name of ['variable', 'fallback', 'val', 'asIs', 'reference', 'inline', 'raw']) {
      expect(isModeName(name)).toBe(true)
    }
    for (const value of ['asis', 'Val', '', 1, null, undefined, {}]) {
      expect(isModeName(value)).toBe(false)
    }
  })
})

describe('isContainer', () => {
  it('is true for an array and a plain object, false for anything else', () => {
    expect(isContainer([])).toBe(true)
    expect(isContainer({})).toBe(true)
    expect(isContainer(Object.create(null))).toBe(true)
    expect(isContainer(new Date())).toBe(false)
    expect(isContainer(null)).toBe(false)
    expect(isContainer('a')).toBe(false)
  })
})

describe('the $modes of a theme', () => {
  it('is the plain object under the reserved key of a plain object', () => {
    expect(MODES_KEY).toBe('$modes')
    const modes = { breakpoints: 'asIs' }
    expect(readThemeModes({ $modes: modes, a: 1 })).toBe(modes)
  })

  it('is nothing for a theme without it, with another kind of value there, or that is no plain object', () => {
    expect(readThemeModes({ a: 1 })).toBeUndefined()
    expect(readThemeModes({ $modes: 'asIs' })).toBeUndefined()
    expect(readThemeModes({ $modes: ['asIs'] })).toBeUndefined()
    expect(readThemeModes({ $modes: null })).toBeUndefined()
    expect(readThemeModes(['asIs'])).toBeUndefined()
    expect(readThemeModes(undefined)).toBeUndefined()
  })

  it('lists the entries that are modes, by their current name, and leaves the others out', () => {
    expect(
      toModeEntries({ a: 'raw', b: 'val', c: 'asis', d: 4, e: 'variable', f: 'reference' })
    ).toEqual([
      ['a', 'asIs'],
      ['b', 'val'],
      ['e', 'variable'],
      ['f', 'fallback'],
    ])
    expect(toModeEntries(undefined)).toEqual([])
  })
})
