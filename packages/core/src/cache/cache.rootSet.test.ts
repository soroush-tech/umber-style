import { createCache } from './cache'
import { createMemorySheet } from './sheets'
import { type Sheet, type ThemeBlock } from '../cacheTypes'
import { createStyleTag } from '../server'

afterEach(() => {
  document.head.innerHTML = ''
})

const light = { '--u-a': '1', '--u-b': '2', '--u-c': 'var(--u-b)' }
const dark = { '--u-a': '10', '--u-b': '20', '--u-c': 'var(--u-b)' }
const blocks: ThemeBlock[] = [
  { selector: ':where(:root)', declarations: light, colorScheme: 'light' },
  { selector: ':root[data-theme="dark"],:host([data-theme="dark"])', declarations: dark },
  {
    selector: ':where(:root:not([data-theme]))',
    wraps: ['@media (prefers-color-scheme: dark)'],
    declarations: dark,
    colorScheme: 'dark',
  },
]

function createAppendSheet(): Sheet {
  const rules: string[] = []
  return { rules, insert: (rule) => void rules.push(rule) }
}

function setup(options: { hasPruning?: boolean; hasLayers?: boolean; sheet?: Sheet } = {}) {
  const sheet = options.sheet ?? createMemorySheet()
  const cache = createCache({ hasLayers: false, prefix: 'u', ...options, sheet })
  return { cache, sheet }
}

describe('the root theme set of a cache', () => {
  it('writes the blocks as separate rules without layers, each with the variables in use', () => {
    const { cache, sheet } = setup()
    cache.insertRootSet('u-root-s', blocks)
    // Only the color-schemes are written, no variable is used yet.
    expect(sheet.rules).toEqual([
      ':where(:root){color-scheme:light;}',
      '@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){color-scheme:dark;}}',
    ])
    cache.css({ color: 'var(--u-a)' })
    expect(sheet.rules.slice(-3)).toEqual([
      ':where(:root){--u-a:1;color-scheme:light;}',
      ':root[data-theme="dark"],:host([data-theme="dark"]){--u-a:10;}',
      '@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){--u-a:10;color-scheme:dark;}}',
    ])
  })

  it('writes the blocks as one rule in the theme layer, which grows as variables are used', () => {
    const { cache, sheet } = setup({ hasLayers: true })
    cache.insertRootSet('u-root-s', blocks)
    cache.css({ color: 'var(--u-a)' })
    cache.css({ margin: 'var(--u-c)' })
    const sets = sheet.rules.filter((rule) => rule.startsWith('@layer u-theme{'))
    expect(sets).toEqual([
      '@layer u-theme{:where(:root){--u-a:1;--u-c:var(--u-b);--u-b:2;color-scheme:light;}' +
        ':root[data-theme="dark"],:host([data-theme="dark"]){--u-a:10;--u-c:var(--u-b);--u-b:20;}' +
        '@media (prefers-color-scheme: dark){:where(:root:not([data-theme])){--u-a:10;--u-c:var(--u-b);--u-b:20;color-scheme:dark;}}}',
    ])
  })

  it('does nothing for the same id, and replaces the rules for another one', () => {
    const { cache, sheet } = setup({ hasLayers: true })
    cache.css({ color: 'var(--u-a)' })
    cache.insertRootSet('u-root-s', blocks)
    const before = [...sheet.rules]
    cache.insertRootSet('u-root-s', blocks)
    expect(sheet.rules).toEqual(before)
    cache.insertRootSet('u-root-t', [{ selector: ':where(:root)', declarations: dark }])
    expect(sheet.rules.filter((rule) => rule.includes('--u-a:'))).toEqual([
      '@layer u-theme{:where(:root){--u-a:10;}}',
    ])
    expect(cache.getRules('u-root-s')).toEqual([])
  })

  it('removes every rule of a set that has several where the sheet can remove, and keeps the places right', () => {
    const { cache, sheet } = setup()
    cache.css({ color: 'var(--u-a)' })
    const global = cache.insertGlobal(cache.compileGlobal({ body: { margin: 0 } }))
    cache.insertRootSet('u-root-s', blocks)
    cache.insertRootSet('u-root-t', [{ selector: ':where(:root)', declarations: light }])
    expect(sheet.rules.filter((rule) => rule.includes('data-theme'))).toEqual([])
    global()
    expect(sheet.rules.some((rule) => rule.startsWith('body'))).toBe(false)
  })

  it('appends the new rules in a sheet that cannot remove: the later ones win', () => {
    const { cache, sheet } = setup({ sheet: createAppendSheet() })
    cache.css({ color: 'var(--u-a)' })
    cache.insertRootSet('u-root-s', blocks)
    cache.insertRootSet('u-root-t', [{ selector: ':where(:root)', declarations: dark }])
    expect(sheet.rules.filter((rule) => rule.includes('--u-a:'))).toHaveLength(4)
  })

  it('writes a block with nothing to declare as no rule', () => {
    const { cache, sheet } = setup({ hasLayers: true })
    cache.css({ color: 'var(--u-a)' })
    cache.insertRootSet('u-root-s', [{ selector: ':where(:root)', declarations: { '--u-z': '1' } }])
    expect(sheet.rules.some((rule) => rule.includes('--u-z'))).toBe(false)
  })

  it('declares every variable of every block without pruning', () => {
    const { cache, sheet } = setup({ hasPruning: false })
    cache.insertRootSet('u-root-s', blocks)
    expect(sheet.rules).toHaveLength(3)
    expect(sheet.rules[1]).toBe(
      ':root[data-theme="dark"],:host([data-theme="dark"]){--u-a:10;--u-b:20;--u-c:var(--u-b);}'
    )
  })

  it('gives the full rules of the set, and its variables are used by the page it is extracted for', () => {
    const { cache } = setup({ hasLayers: true })
    cache.registerProperties({ '--u-a': '@property --u-a{syntax:"*";inherits:true;}' })
    const name = cache.css({ color: 'var(--u-a)' })
    cache.insertRootSet('u-root-s', blocks)
    const full = cache.getFullRules('u-root-s')
    expect(full[0]).toBe('@property --u-a{syntax:"*";inherits:true;}')
    expect(full[1]).toContain('--u-b:20;--u-c:var(--u-b);')
    const page = cache.extractPage([name])
    expect(page.ids).toEqual(['u-root-s', name])
    expect(page.css).toContain(
      '@layer u-theme{:where(:root){--u-a:1;color-scheme:light;}' +
        ':root[data-theme="dark"],:host([data-theme="dark"]){--u-a:10;}'
    )
    expect(page.css).not.toContain('--u-b')
    expect(cache.extractPage([name], { carried: new Set(['u-root-s']) }).ids).toEqual([name])
  })

  it('pulls in the variables that the values of every block refer to', () => {
    const { cache } = setup({ hasLayers: true })
    const name = cache.css({ margin: 'var(--u-c)' })
    cache.insertRootSet('u-root-s', blocks)
    expect(cache.extractPage([name]).css).toContain('--u-b:20;--u-c:var(--u-b);')
  })
})

describe('the root theme set that a server rendered', () => {
  it('is replaced by the browser: its rules are removed, and the set the browser declares is written', () => {
    const server = setup({ hasLayers: true })
    server.cache.css({ color: 'var(--u-a)' })
    server.cache.insertRootSet('u-root-s', blocks)
    const element = document.createElement('style')
    element.dataset.style = 'u'
    element.textContent = createStyleTag(server.cache).replace(/^<style[^>]*>|<\/style>$/g, '')
    document.head.appendChild(element)
    const sheet = createMemorySheet()
    const cache = createCache({ hasLayers: true, prefix: 'u', sheet })
    const count = () => (element.sheet as CSSStyleSheet).cssRules.length
    const before = count()
    cache.insertRootSet('u-root-s', blocks)
    expect(count()).toBeLessThan(before)
    expect(sheet.rules.some((rule) => rule.includes('data-theme="dark"'))).toBe(true)
  })
})

describe('the theme set of a nested provider', () => {
  const nested = (name: string): ThemeBlock[] => [
    { selector: `.${name}:not([data-theme])`, declarations: light },
    {
      selector: `.${name}:not([data-theme])`,
      wraps: ['@scope ([data-theme="dark"]) to ([data-theme])'],
      declarations: dark,
    },
  ]

  it('writes its blocks as one rule in the theme layer and grows with the variables in use', () => {
    const { cache, sheet } = setup({ hasLayers: true })
    cache.insertThemeSet('u-theme-n', nested('u-theme-n'))
    cache.css({ color: 'var(--u-a)' })
    expect(sheet.rules.filter((rule) => rule.includes('u-theme-n'))).toEqual([
      '@layer u-theme{.u-theme-n:not([data-theme]){--u-a:1;}' +
        '@scope ([data-theme="dark"]) to ([data-theme]){.u-theme-n:not([data-theme]){--u-a:10;}}}',
    ])
    expect(cache.getRules('u-theme-n')).toHaveLength(1)
  })

  it('is kept: the same id again does nothing, and the root set does not replace it', () => {
    const { cache, sheet } = setup({ hasLayers: true })
    cache.css({ color: 'var(--u-a)' })
    cache.insertThemeSet('u-theme-n', nested('u-theme-n'))
    cache.insertRootSet('u-root-s', blocks)
    const before = [...sheet.rules]
    cache.insertThemeSet('u-theme-n', nested('u-theme-n'))
    expect(sheet.rules).toEqual(before)
    cache.insertRootSet('u-root-t', blocks.slice(0, 1))
    expect(sheet.rules.filter((rule) => rule.includes('u-theme-n'))).toHaveLength(1)
  })

  it('writes the variables that its values refer to, and keeps the places of rules after it', () => {
    const { cache, sheet } = setup()
    cache.css({ margin: 'var(--u-c)' })
    const global = cache.insertGlobal(cache.compileGlobal({ body: { margin: 0 } }))
    cache.insertThemeSet('u-theme-n', nested('u-theme-n'))
    cache.css({ padding: 'var(--u-a)' })
    global()
    expect(sheet.rules.filter((rule) => rule.includes('--u-b:'))).toHaveLength(2)
    expect(sheet.rules.some((rule) => rule.startsWith('body'))).toBe(false)
  })

  it('is part of a page that has its class, with the variables the page uses', () => {
    const { cache } = setup({ hasLayers: true })
    const name = cache.css({ color: 'var(--u-a)' })
    cache.insertThemeSet('u-theme-n', nested('u-theme-n'))
    expect(cache.extractPage([name, 'u-theme-n']).css).toContain(
      '@layer u-theme{.u-theme-n:not([data-theme]){--u-a:1;}'
    )
    expect(cache.extractPage([name]).css).not.toContain('u-theme-n')
  })

  it('is all of its variables on a page without pruning', () => {
    const { cache } = setup({ hasPruning: false })
    cache.insertThemeSet('u-theme-n', nested('u-theme-n'))
    expect(cache.extractPage(['u-theme-n']).css).toContain('--u-c:var(--u-b);')
  })
})
