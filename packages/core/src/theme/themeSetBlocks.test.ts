import type { ThemeBlock } from '../cacheTypes'
import { readThemeSet, type ThemeSetProps } from './themeSet'
import {
  createNestedSetBlocks,
  createRootSetBlocks,
  createThemeSetRules,
  hashThemeBlocks,
} from './themeSetBlocks'

const themes = { light: {}, dark: {}, contrast: {} }

/** The settings of a valid set, with `props` changed. */
function read(props: ThemeSetProps = {}, isOutermost = true) {
  return readThemeSet({ themes, defaultTheme: 'light', system: true, ...props }, { isOutermost })
}

describe('the blocks of a set', () => {
  const declared = {
    light: { '--u-a': '1' },
    dark: { '--u-a': '2' },
    contrast: { '--u-a': '3' },
  }
  const settings = (props: ThemeSetProps = {}, isOutermost = true) =>
    read(props, isOutermost) as NonNullable<ReturnType<typeof read>>

  const marked = ':root[data-theme="system"],:host([data-theme="system"])'

  it('writes the default with its own name in one block, each other name, then the marked blocks', () => {
    expect(createRootSetBlocks(settings({ defaultTheme: 'dark' }), declared)).toEqual([
      {
        selector: ':where(:root),:root[data-theme="dark"],:host([data-theme="dark"])',
        wraps: [],
        declarations: declared.dark,
        colorScheme: 'dark',
      },
      {
        selector: ':root[data-theme="light"],:host([data-theme="light"])',
        wraps: [],
        declarations: declared.light,
        colorScheme: 'light',
      },
      {
        selector: ':root[data-theme="contrast"],:host([data-theme="contrast"])',
        wraps: [],
        declarations: declared.contrast,
        colorScheme: undefined,
      },
      {
        selector: marked,
        wraps: ['@media (prefers-color-scheme: dark)'],
        declarations: declared.dark,
        colorScheme: 'dark',
      },
      {
        selector: marked,
        wraps: ['@media not (prefers-color-scheme: dark)'],
        declarations: declared.light,
        colorScheme: 'light',
      },
    ])
  })

  it('adds the media rule of the dark choice for system, and marks nothing', () => {
    const blocks = createRootSetBlocks(settings({ defaultTheme: 'system' }), declared)
    expect(blocks.map(({ selector }) => selector)).not.toContain(marked)
    expect(blocks[0].selector).toBe(
      ':where(:root),:root[data-theme="light"],:host([data-theme="light"])'
    )
    expect(blocks.at(-1)).toEqual({
      selector: ':where(:root:not([data-theme]))',
      wraps: ['@media (prefers-color-scheme: dark)'],
      declarations: declared.dark,
      colorScheme: 'dark',
    })
    expect(blocks[0].declarations).toBe(declared.light)
  })

  it('skips a name that has no declarations', () => {
    // The default block, and the marked block of the light preference.
    expect(createRootSetBlocks(settings(), { light: declared.light })).toHaveLength(2)
  })

  it('writes a following provider on the class without the attribute, and a scope for each other name', () => {
    const blocks = createNestedSetBlocks('u-theme-x', settings({}, false), declared, 'following')
    expect(blocks.map(({ selector, wraps }) => [selector, wraps])).toEqual([
      ['.u-theme-x:not([data-theme])', []],
      ['.u-theme-x:not([data-theme])', ['@scope ([data-theme="dark"]) to ([data-theme])']],
      ['.u-theme-x:not([data-theme])', ['@scope ([data-theme="contrast"]) to ([data-theme])']],
      [
        '.u-theme-x:not([data-theme])',
        ['@media (prefers-color-scheme: dark)', '@scope ([data-theme="system"]) to ([data-theme])'],
      ],
      [
        '.u-theme-x:not([data-theme])',
        [
          '@media not (prefers-color-scheme: dark)',
          '@scope ([data-theme="system"]) to ([data-theme])',
        ],
      ],
    ])
    expect(blocks.every((block) => block.colorScheme === undefined)).toBe(true)
  })

  it('declares color schemes of a following provider only when colorSchemes was given', () => {
    const blocks = createNestedSetBlocks(
      'u-theme-x',
      settings({ colorSchemes: { dark: 'dark' } }, false),
      declared,
      'following'
    )
    expect(blocks.map((block) => block.colorScheme)).toEqual([
      'light',
      'dark',
      undefined,
      'dark',
      'light',
    ])
  })

  it('adds the dark choice of system under a media rule and a scope of the root', () => {
    const blocks = createNestedSetBlocks(
      'u-theme-x',
      settings({ defaultTheme: 'system' }, false),
      declared,
      'following'
    )
    expect(blocks.at(-1)).toEqual({
      selector: '.u-theme-x:not([data-theme])',
      wraps: [
        '@media (prefers-color-scheme: dark)',
        '@scope (:root:not([data-theme]),[data-theme="system"]) to ([data-theme])',
      ],
      declarations: declared.dark,
      colorScheme: undefined,
    })
  })

  describe('a nested provider with a switch', () => {
    const own = settings({ switchKey: 'panel' }, false)
    const whole = {
      light: { '--u-a': '1', '--u-same': 'x', '--u-own': 'red' },
      dark: { '--u-a': '2', '--u-same': 'x', '--u-own': 'red' },
      contrast: { '--u-a': '3', '--u-same': 'x', '--u-own': 'red' },
    }

    it('writes a rule for each name, with the variables that are not the same in every name', () => {
      const blocks = createNestedSetBlocks('u-theme-x', own, whole, 'switch', [
        { '--u-a': '1', '--u-same': 'x', '--u-own': 'blue' },
      ])
      expect(blocks.map(({ selector }) => selector)).toEqual([
        '.u-theme-x[data-theme="light"]',
        '.u-theme-x[data-theme="dark"]',
        '.u-theme-x[data-theme="contrast"]',
        '.u-theme-x[data-theme="system"]',
        '.u-theme-x[data-theme="system"]',
      ])
      expect(blocks[1]).toEqual({
        selector: '.u-theme-x[data-theme="dark"]',
        wraps: [],
        declarations: { '--u-a': '2', '--u-own': 'red' },
        colorScheme: 'dark',
      })
    })

    it('leaves a variable that is the same in every name and every state above to the page', () => {
      const blocks = createNestedSetBlocks('u-theme-x', own, whole, 'switch', [
        { '--u-a': '1', '--u-same': 'x', '--u-own': 'red' },
      ])
      expect(blocks[0].declarations).toEqual({ '--u-a': '1' })
    })

    it('writes a variable that only some names have, and takes a name with no theme as empty', () => {
      const blocks = createNestedSetBlocks('u-theme-x', own, { light: { '--u-a': '1' } }, 'switch')
      // The names, then the marked blocks of the dark and the light preference.
      expect(blocks.map(({ declarations }) => declarations)).toEqual([
        { '--u-a': '1' },
        {},
        {},
        {},
        { '--u-a': '1' },
      ])
    })

    it('shares the light choice with no attribute, and adds the dark one under a media rule, for system', () => {
      const system = settings({ switchKey: 'panel', defaultTheme: 'system' }, false)
      const blocks = createNestedSetBlocks('u-theme-x', system, whole, 'switch')
      expect(blocks).toHaveLength(4)
      expect([blocks[0], blocks[3]]).toEqual([
        {
          selector: '.u-theme-x[data-theme="light"],.u-theme-x:not([data-theme])',
          wraps: [],
          declarations: { '--u-a': '1' },
          colorScheme: 'light',
        },
        {
          selector: '.u-theme-x:not([data-theme])',
          wraps: ['@media (prefers-color-scheme: dark)'],
          declarations: { '--u-a': '2' },
          colorScheme: 'dark',
        },
      ])
    })
  })

  it('names blocks by what they write', () => {
    const blocks = createRootSetBlocks(settings(), declared)
    expect(hashThemeBlocks(blocks)).toBe(hashThemeBlocks([...blocks]))
    expect(hashThemeBlocks(blocks)).not.toBe(hashThemeBlocks(blocks.slice(1)))
    expect(hashThemeBlocks([{ selector: 'a', declarations: {} }])).toEqual(expect.any(String))
  })
})

describe('createThemeSetRules', () => {
  const blocks: ThemeBlock[] = [
    { selector: ':where(:root)', declarations: { '--u-a': '1' }, colorScheme: 'light' },
    { selector: '.x', declarations: {} },
    {
      selector: '.y',
      wraps: ['@media (a)', '@scope (b) to (c)'],
      declarations: { '--u-a': '2', '--u-b': '3' },
    },
  ]

  it('writes every block with something to declare, in one rule in the theme layer', () => {
    expect(createThemeSetRules('u', true, blocks)).toEqual([
      '@layer u-theme{:where(:root){--u-a:1;color-scheme:light;}' +
        '@media (a){@scope (b) to (c){.y{--u-a:2;--u-b:3;}}}}',
    ])
  })

  it('writes one rule for each block without layers, and none when nothing is declared', () => {
    expect(createThemeSetRules('u', false, blocks)).toHaveLength(2)
    expect(createThemeSetRules('u', true, [blocks[1]])).toEqual([])
  })
})
