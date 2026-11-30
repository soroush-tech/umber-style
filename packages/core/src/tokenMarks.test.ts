import { mergeDeep } from './mergeDeep'
import { isSameTheme } from './sameTheme'
import { MODE_MARK } from './tokenMode'
import { asIs, fallback, val, variable } from './tokenMarks'

const marks = [
  ['variable', variable],
  ['fallback', fallback],
  ['val', val],
  ['asIs', asIs],
] as const

/** The mark of `value`. */
const readMark = (value: unknown) => (value as Record<symbol, unknown>)[MODE_MARK]

describe.each(marks)('%s()', (name, mark) => {
  it('gives back the same object, typed as its argument', () => {
    const theme = { palette: { primary: '#0b57d0' }, list: [1, 2] }
    const marked = mark(theme)
    expect(marked).toBe(theme)
    expectTypeOf(marked).toEqualTypeOf<{ palette: { primary: string }; list: number[] }>()
  })

  it('sets an own enumerable symbol key that a spread and Object.assign copy', () => {
    const marked = mark({ a: 1 })
    expect(Object.getOwnPropertyDescriptor(marked, MODE_MARK)).toEqual({
      value: name,
      enumerable: true,
      writable: true,
      configurable: true,
    })
    expect(readMark({ ...marked })).toBe(name)
    expect(readMark(Object.assign({}, marked))).toBe(name)
  })

  it('is no key, no member of a for in, no JSON and no entry', () => {
    const marked = mark({ a: 1, b: { c: 2 } })
    const keys: string[] = []
    for (const key in marked) keys.push(key)
    expect(keys).toEqual(['a', 'b'])
    expect(Object.keys(marked)).toEqual(['a', 'b'])
    expect(Object.entries(marked)).toEqual([
      ['a', 1],
      ['b', { c: 2 }],
    ])
    expect(Object.values(marked)).toEqual([1, { c: 2 }])
    expect(JSON.stringify(marked)).toBe('{"a":1,"b":{"c":2}}')
  })

  it('marks an array too', () => {
    const marked = mark([1, 2])
    expect([...marked]).toEqual([1, 2])
    expect(marked.length).toBe(2)
    expect(readMark(marked)).toBe(name)
  })

  it('throws a TypeError naming the mark and `modes` for a value that is no object', () => {
    for (const value of [1, 'red', true, undefined, null, () => 1]) {
      expect(() => mark(value as never)).toThrow(TypeError)
      expect(() => mark(value as never)).toThrow(new RegExp(`^${name}\\(\\) marks an object`))
      expect(() => mark(value as never)).toThrow(/with `modes`/)
    }
    expect(() => mark(null as never)).toThrow('and got null.')
    expect(() => mark(1 as never)).toThrow('and got number.')
  })

  it('throws a TypeError for a frozen object', () => {
    expect(() => mark(Object.freeze({ a: 1 }))).toThrow(
      new TypeError(
        `${name}() cannot mark a frozen or sealed object. Mark it before it is frozen, or mark a copy of it ({ ...value }).`
      )
    )
  })

  it('stays when the engine merges two themes, whichever one has it', () => {
    const base = mark({ a: { b: 1 }, c: 2 })
    expect(readMark(mergeDeep(base, { c: 3 }))).toBe(name)
    expect(readMark(mergeDeep({ x: 1 } as object, base))).toBe(name)
  })

  it('makes a theme another theme', () => {
    expect(isSameTheme(mark({ a: 1 }), { a: 1 })).toBe(false)
    expect(isSameTheme(mark({ a: 1 }), mark({ a: 1 }))).toBe(true)
  })
})

it('a deeper mark of another mode, in an outer one, keeps each own', () => {
  const theme = asIs({ inner: variable({ a: 1 }) })
  expect(readMark(theme)).toBe('asIs')
  expect(readMark(theme.inner)).toBe('variable')
})
