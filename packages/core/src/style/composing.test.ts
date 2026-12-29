import { findComposing, finishStyle, readCompositionKey, searchStyle } from './composing'
import { markValue, readComposedKey } from './markedValue'
import type { StyleObject } from './mergeStyles'

const finish = (merged: object) => ({ ...merged, order: 1 })
const first = markValue('first', { n: 1 }, undefined, { finish })
const second = markValue('second', { n: 2 }, undefined, { carry: () => ({}) })
const plain = markValue('plain', { n: 3 }, undefined, {})

describe('composing values', () => {
  it('are found at the top level of a style, of its `web` part and of each style of a list, in order', () => {
    const style = { a: second, b: [1, first], '&:hover': { c: first }, web: { d: first, e: plain } }
    expect(findComposing(style)).toEqual([second, first])
    expect(findComposing([{ a: first }, [false, { b: second }]])).toEqual([first, second])
    expect(findComposing({ a: plain, b: 'x', c: null })).toBeUndefined()
    expect(findComposing(null)).toBeUndefined()
    expect(findComposing('a b')).toBeUndefined()
  })

  it('are read by their mark and values', () => {
    expect(readComposedKey(first)).toBe('["first",{"n":1}]')
    expect(readComposedKey(plain)).toBeUndefined()
    expect(readComposedKey(null)).toBeUndefined()
    expect(readCompositionKey([first, second])).toBe('["first",{"n":1}]["second",{"n":2}]')
    expect(readCompositionKey(undefined)).toBe('')
  })

  it('give the style that is compiled by their `finish`, and leave a plain style as it is', () => {
    const style = { a: first, b: second } as never as StyleObject
    expect(finishStyle(style, searchStyle(style))).toEqual({ ...(style as object), order: 1 })
    const still = { top: 0 }
    expect(finishStyle(still, searchStyle(still))).toBe(still)
  })
})
