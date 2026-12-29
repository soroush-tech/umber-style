// @vitest-environment node
// The memo of contents with composing values: every call of a sequence of generated styles, some with
// composing values, is made on a cache with the memo and on one without, and both give the same classes,
// rules and registered styles.
import { markValue, type StyleObject } from '../style'
import type { ClassValue } from '../cacheTypes'
import { createCache } from './cache'
import { createMemorySheet } from './sheets'

/** A style that adds `name` to the `fontFamily` of its element; a new value each call, as in a render. */
function add(name: string): StyleObject {
  const key = `--add-${name}`
  const value = markValue('add', { name }, undefined, {
    finish: ({ [key]: _value, fontFamily, ...rest }) => ({
      ...rest,
      fontFamily: fontFamily === undefined ? name : `${String(fontFamily)}, ${name}`,
    }),
  })
  return { [key]: value as never }
}

/** A random number generator of a fixed seed (mulberry32), so that the generated styles are the same each run. */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const NAMES = ['a', 'b', '1']
/** Plain values, among them the texts that a composing value is told by. */
const VALUES = ['x', 1, '1', '["add",{"name":"a"}]']
const KEYS = ['fontFamily', 'top', '--add-a']

/** The parts of a style: each either a plain declaration or a composing value, at the top or nested. */
function createStyle(random: () => number): (() => object)[] {
  return Array.from({ length: 1 + Math.floor(random() * 3) }, () => {
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
    const name = pick(NAMES)
    const plain = { [pick(KEYS)]: pick(VALUES) }
    const roll = random()
    if (roll < 0.35) return () => add(name)
    if (roll < 0.45) return () => ({ '&:hover': add(name) })
    if (roll < 0.55) return () => ({ '&:hover': plain })
    return () => plain
  })
}

describe('the memo of contents with composing values', () => {
  it('gives every class, rule and registered style of the full path, on generated styles', () => {
    const random = createRandom(392)
    const styles = Array.from({ length: 150 }, () => createStyle(random))
    const make = (hasStyleMemo: boolean) => {
      const sheet = createMemorySheet()
      return {
        sheet,
        cache: createCache({ prefix: 'm', sheet, hasStyleMemo, hasDevChecks: false }),
      }
    }
    const off = make(false)
    const on = make(true)
    for (let call = 0; call < 1500; call++) {
      const parts = styles[Math.floor(random() * styles.length)]
      const run = ({ cache }: ReturnType<typeof make>) =>
        cache.css(...(parts.map((part) => part()) as ClassValue[]))
      expect(run(on)).toBe(run(off))
    }
    expect(on.sheet.rules).toEqual(off.sheet.rules)
    expect([...on.cache.registered.keys()]).toEqual([...off.cache.registered.keys()])
    expect(on.cache.extract()).toEqual(off.cache.extract())
  })

  it('does not compile a joined style again for new values of the same contents', () => {
    const finish = vi.fn((style: StyleObject) => ({ ...style, order: 1 }))
    const cache = createCache({ prefix: 'm', sheet: createMemorySheet(), hasStyleMemo: true })
    const read = () =>
      cache.css({ top: 0, '--f': markValue('f', {}, undefined, { finish }) } as never)
    const className = read()
    // The second call of the same contents remembers them.
    read()
    finish.mockClear()
    expect(read()).toBe(className)
    expect(finish).not.toHaveBeenCalled()
  })
})
