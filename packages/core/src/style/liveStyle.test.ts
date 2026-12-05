// @vitest-environment node
import { createCache, createMemorySheet } from '../cache'
import { findInvalidValues } from '../cache/findInvalidValues'
import { compileGlobalRules } from '../sheet/globalStyles'
import { createLiveValue, writeLiveValue } from '../theme/liveValue'
import { DEFAULT_SCOPING } from './scope'
import { compileRules } from './serialize'
import { mergeStyles, type StyleObject } from './mergeStyles'

/** A style written past what the types take. */
const untyped = (style: object) => style as StyleObject

describe('a live value as the value of a property', () => {
  it('is written as its reference, in a style, a nested selector, an at-rule and a list of fallbacks', () => {
    const left = createLiveValue('--s-value-1', 10, '%')
    expect(
      compileRules('.a', {
        left,
        '&:hover': { top: left },
        '@media (min-width: 40em)': { width: [left, '5px'] },
      })
    ).toEqual([
      '.a{left:var(--s-value-1, 10%);}',
      '.a:hover{top:var(--s-value-1, 10%);}',
      '@media (min-width: 40em){.a{width:var(--s-value-1, 10%);width:5px;}}',
    ])
  })

  it('is the same text whatever the value holds, and for a value made from a percentage', () => {
    const left = createLiveValue('--s-value-2', '10%')
    const before = compileRules('.a', { left })
    writeLiveValue(left, '60%')
    expect(compileRules('.a', { left })).toEqual(before)
    expect(before).toEqual(['.a{left:var(--s-value-2, 10%);}'])
  })

  it('is a value, not a nested style, when styles are merged', () => {
    const left = createLiveValue('--s-value-3', 1)
    expect(mergeStyles([{ left }, { left, top: 2 }])).toEqual({ left, top: 2 })
  })

  it('gives one class for each reference, the same one whatever the value holds', () => {
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 's', sheet })
    const left = createLiveValue('--s-value-4', 5)
    const first = cache.css({ left })
    writeLiveValue(left, 9)
    expect(cache.css({ left })).toBe(first)
    expect(cache.css({ left: String(left) })).toBe(first)
    expect(sheet.rules.join('')).toContain('left:var(--s-value-4, 5)')
    expect(sheet.rules.filter((rule) => rule.includes('--s-value-4'))).toHaveLength(1)
  })

  it('is no invalid value, in a list or nested', () => {
    const left = createLiveValue('--s-value-5', 1)
    expect(
      findInvalidValues(untyped({ left, top: [left, 1], '&:hover': { width: left } }))
    ).toEqual([])
  })

  it('is a declaration in global styles, not a nested rule', () => {
    const left = createLiveValue('--s-value-6', 1)
    expect(
      compileGlobalRules(
        { body: { left } },
        { hasColorFallbacks: true, scoping: DEFAULT_SCOPING, hasValueRepair: false }
      )
    ).toEqual(['body{left:var(--s-value-6, 1);}'])
  })
})
