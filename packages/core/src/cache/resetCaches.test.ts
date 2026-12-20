import { createCache } from './cache'
import { createMemorySheet } from './sheets'
import { type Sheet } from '../cacheTypes'
import { resetForTests } from '../testing'

afterEach(() => resetForTests())

const blocks = [{ selector: ':where(:root)', declarations: { '--u-a': '1' } }]
const other = [{ selector: ':where(:root)', declarations: { '--u-a': '2' } }]

function createAppendSheet(): Sheet {
  const rules: string[] = []
  return { rules, insert: (rule) => void rules.push(rule) }
}

describe('a cache that a test holds across resetForTests', () => {
  it('has no root theme or theme set after it, in the page and in the sheet', () => {
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'u', hasLayers: false, sheet })
    cache.insertRootSet('u-root-a', blocks)
    cache.insertThemeSet('u-set-a', other)
    cache.markUsed(['--u-a'])
    expect(cache.extractPage([]).css).toContain(':where(:root)')
    resetForTests()
    expect(cache.extractPage([]).css).toBe('')
    expect(sheet.rules).toEqual([])
  })

  it('starts the next root theme from nothing', () => {
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'u', hasLayers: false, sheet })
    cache.insertRootSet('u-root-a', blocks)
    resetForTests()
    cache.insertRootSet('u-root-a', blocks)
    cache.markUsed(['--u-a'])
    expect(sheet.rules).toEqual([':where(:root){--u-a:1;}'])
  })

  it('forgets the theme sets when a set is inserted first, and when a variable is marked first', () => {
    const cache = createCache({ prefix: 'u', hasLayers: false, sheet: createMemorySheet() })
    cache.insertThemeSet('u-set-a', blocks)
    resetForTests()
    cache.insertThemeSet('u-set-b', other)
    cache.markUsed(['--u-a'])
    expect(cache.extractPage([]).css).toBe('')
    cache.insertThemeSet('u-set-c', blocks)
    resetForTests()
    cache.markUsed(['--u-a'])
    expect(cache.extractPage([]).css).toBe('')
  })

  it('leaves the rules in a sheet that cannot remove one, and still forgets the roots', () => {
    const sheet = createAppendSheet()
    const cache = createCache({ prefix: 'u', hasLayers: false, sheet })
    cache.insertRootSet('u-root-a', blocks)
    cache.markUsed(['--u-a'])
    resetForTests()
    expect(cache.extractPage([]).css).toBe('')
    expect(sheet.rules).toHaveLength(1)
  })

  it('does nothing to a cache that holds no root', () => {
    const cache = createCache({ prefix: 'u', hasLayers: false, sheet: createMemorySheet() })
    resetForTests()
    expect(cache.extractPage([]).css).toBe('')
  })
})
