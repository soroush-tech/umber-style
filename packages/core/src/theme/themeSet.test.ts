import type { ThemeBlock } from '../cacheTypes'
import {
  createNestedSetBlocks,
  createRootSetBlocks,
  createThemeSetRules,
  hashThemeBlocks,
  readDefaultName,
  readKnownName,
  readShownName,
  readSwitchAttribute,
  completeThemeSet,
  readThemeSet,
  readThemeSetDraft,
  type ThemeSetProps,
} from './themeSet'

const themes = { light: {}, dark: {}, contrast: {} }
const outermost = { isOutermost: true }
const nested = { isOutermost: false }

/** The settings of a valid set, with `props` changed. */
function read(props: ThemeSetProps = {}, isOutermost = true) {
  return readThemeSet({ themes, defaultTheme: 'light', ...props }, { isOutermost })
}

describe('readThemeSet', () => {
  it('is undefined for a provider with no themes, which keeps behaving as it did', () => {
    expect(readThemeSet({ theme: {} }, outermost)).toBeUndefined()
    expect(readThemeSet({}, outermost)).toBeUndefined()
  })

  it('throws for a provider that has neither theme nor themes where one is required', () => {
    expect(() => readThemeSet({}, { isOutermost: true, isRequired: true })).toThrow(
      /pass theme or themes/
    )
    expect(readThemeSet({ theme: {} }, { isOutermost: true, isRequired: true })).toBeUndefined()
  })

  it('reads the defaults of a set', () => {
    expect(read()).toEqual({
      names: ['light', 'dark', 'contrast'],
      defaultTheme: 'light',
      attribute: 'data-theme',
      storageKey: 'umber-theme',
      system: { light: 'light', dark: 'dark' },
      colorSchemes: { light: 'light', dark: 'dark' },
      switchKey: undefined,
      hasColorSchemes: false,
    })
  })

  it('takes the color scheme of a name from colorSchemes, else from light, dark and the system names', () => {
    const settings = read({
      themes: { day: {}, night: {}, contrast: {}, light: {} },
      defaultTheme: 'system',
      system: { light: 'day', dark: 'night' },
      colorSchemes: { contrast: 'light dark', light: 'dark' },
    })
    expect(settings?.colorSchemes).toEqual({
      day: 'light',
      night: 'dark',
      contrast: 'light dark',
      light: 'dark',
    })
    expect(settings?.hasColorSchemes).toBe(true)
  })

  it('takes attribute, storageKey and switchKey of a nested provider', () => {
    const settings = read({ attribute: 'data-mode', storageKey: 'k', switchKey: 'panel' }, false)
    expect(settings).toMatchObject({
      attribute: 'data-mode',
      storageKey: 'k',
      switchKey: 'panel',
    })
  })

  it('stores the choice of a switch under umber-theme:<switchKey> unless storageKey says otherwise', () => {
    expect(read({ switchKey: 'panel' }, false)?.storageKey).toBe('umber-theme:panel')
    expect(read({}, false)?.storageKey).toBe('umber-theme')
  })

  it('takes a theme that is the name to show, in the outermost provider too', () => {
    expect(() => read({ theme: 'dark' })).not.toThrow()
    expect(() => read({ theme: 'dark' }, false)).not.toThrow()
  })

  it.each([
    [{ theme: {} }, /with themes it is the name to show/],
    [{ theme: 'nope' }, /theme "nope" must be one of/],
    [{ isRoot: true }, /isRoot cannot be used with themes/],
    [{ colorScheme: 'dark' as const }, /use colorSchemes/],
    [{ themes: {} }, /at least one theme/],
    [{ themes: { 'a b': {} } }, /letters, digits/],
    [{ themes: { system: {}, light: {} } }, /keyword of defaultTheme/],
    [{ defaultTheme: 'nope' }, /defaultTheme must be one of/],
    [{ defaultTheme: undefined }, /defaultTheme is required on the outermost provider/],
    [{ defaultTheme: 'system', themes: { light: {} } }, /needs both names of system/],
    [{ attribute: 'theme' }, /attribute must be/],
  ])('throws a TypeError for %j', (props, message) => {
    expect(() => read(props as ThemeSetProps)).toThrow(TypeError)
    expect(() => read(props as ThemeSetProps)).toThrow(message)
  })

  it('throws for a switchKey on the outermost provider, and for one that is not a non-empty string', () => {
    expect(() => read({ switchKey: 'panel' })).toThrow(/switchKey is for a nested provider/)
    expect(() => read({ switchKey: '' }, false)).toThrow(/switchKey must be a non-empty string/)
    expect(() => read({ switchKey: 3 as unknown as string }, false)).toThrow(/non-empty string/)
    expect(() => readThemeSet({ themes, defaultTheme: 'system' }, nested)).not.toThrow()
  })
})

describe('the default of a follower', () => {
  const follow = (props: ThemeSetProps, inheritedDefault?: string) =>
    readThemeSet({ themes, ...props }, { isOutermost: false, inheritedDefault })

  it('takes the default of the switch above when it was given none', () => {
    expect(follow({}, 'dark')?.defaultTheme).toBe('dark')
    expect(follow({}, 'system')?.defaultTheme).toBe('system')
  })

  it('keeps a default it was given (even when it is not the switch above), and ignores the inherited one on the outermost provider', () => {
    expect(follow({ defaultTheme: 'light' }, 'light')?.defaultTheme).toBe('light')
    expect(follow({ defaultTheme: 'contrast' }, 'light')?.defaultTheme).toBe('contrast')
    expect(
      readThemeSet(
        { themes, defaultTheme: 'dark' },
        { isOutermost: true, inheritedDefault: 'light' }
      )?.defaultTheme
    ).toBe('dark')
  })

  it('throws where there is no default to take: the outermost provider, a switchKey, nothing above', () => {
    expect(() => read({ defaultTheme: undefined })).toThrow(
      /defaultTheme is required on the outermost/
    )
    expect(() =>
      readThemeSet({ themes }, { isOutermost: true, inheritedDefault: 'light' })
    ).toThrow(/defaultTheme is required on the outermost/)
    expect(() => follow({ switchKey: 'panel' }, 'light')).toThrow(/with a switchKey/)
    expect(() => follow({})).toThrow(/no provider with themes is above/)
  })

  it('checks the inherited default against its own names', () => {
    expect(() => follow({}, 'sepia')).toThrow(/defaultTheme must be one of/)
    expect(() => follow({ themes: { light: {} } }, 'system')).toThrow(/needs both names of system/)
  })

  it('leaves the default of a follower open in a draft, to complete where the tree is known', () => {
    const draft = readThemeSetDraft({ themes }, { isOutermost: false })
    expect(draft?.defaultTheme).toBeUndefined()
    expect(completeThemeSet(draft as NonNullable<typeof draft>, 'dark').defaultTheme).toBe('dark')
    expect(readThemeSetDraft({ theme: {} }, nested)).toBeUndefined()
  })
})

describe('the blocks of a set', () => {
  const declared = {
    light: { '--u-a': '1' },
    dark: { '--u-a': '2' },
    contrast: { '--u-a': '3' },
  }
  const settings = (props: ThemeSetProps = {}, isOutermost = true) =>
    read(props, isOutermost) as NonNullable<ReturnType<typeof read>>

  it('names the default theme of a set as its default, or the light choice of system', () => {
    expect(readDefaultName(settings())).toBe('light')
    expect(readDefaultName(settings({ defaultTheme: 'system' }))).toBe('light')
    expect(readDefaultName(settings({ defaultTheme: 'contrast' }))).toBe('contrast')
  })

  it('reads the name a store holds against the names of the set', () => {
    expect(readKnownName(settings(), 'dark')).toBe('dark')
    expect(readKnownName(settings(), 'sepia')).toBeUndefined()
    expect(readKnownName(settings(), undefined)).toBeUndefined()
    expect(readShownName(settings({ defaultTheme: 'contrast' }), 'dark')).toBe('dark')
    expect(readShownName(settings({ defaultTheme: 'contrast' }), 'sepia')).toBe('contrast')
    expect(readShownName(settings({ defaultTheme: 'system' }), undefined)).toBe('light')
  })

  it('renders the attribute of a switch: the chosen name, else the default, none for system', () => {
    expect(readSwitchAttribute(settings(), 'dark')).toBe('dark')
    expect(readSwitchAttribute(settings(), undefined)).toBe('light')
    expect(readSwitchAttribute(settings({ defaultTheme: 'system' }), undefined)).toBeUndefined()
    expect(readSwitchAttribute(settings({ defaultTheme: 'system' }), 'dark')).toBe('dark')
  })

  it('writes the default on :where(:root) and each name on the root and on a shadow host', () => {
    expect(createRootSetBlocks(settings(), declared)).toEqual([
      { selector: ':where(:root)', wraps: [], declarations: declared.light, colorScheme: 'light' },
      {
        selector: ':root[data-theme="light"],:host([data-theme="light"])',
        wraps: [],
        declarations: declared.light,
        colorScheme: 'light',
      },
      {
        selector: ':root[data-theme="dark"],:host([data-theme="dark"])',
        wraps: [],
        declarations: declared.dark,
        colorScheme: 'dark',
      },
      {
        selector: ':root[data-theme="contrast"],:host([data-theme="contrast"])',
        wraps: [],
        declarations: declared.contrast,
        colorScheme: undefined,
      },
    ])
  })

  it('adds the media rule of the dark choice for system', () => {
    const blocks = createRootSetBlocks(settings({ defaultTheme: 'system' }), declared)
    expect(blocks.at(-1)).toEqual({
      selector: ':where(:root:not([data-theme]))',
      wraps: ['@media (prefers-color-scheme: dark)'],
      declarations: declared.dark,
      colorScheme: 'dark',
    })
    expect(blocks[0].declarations).toBe(declared.light)
  })

  it('skips a name that has no declarations', () => {
    expect(createRootSetBlocks(settings(), { light: declared.light })).toHaveLength(2)
  })

  it('writes a following provider on the class without the attribute, and a scope for each other name', () => {
    const blocks = createNestedSetBlocks('u-theme-x', settings({}, false), declared, 'following')
    expect(blocks.map(({ selector, wraps }) => [selector, wraps])).toEqual([
      ['.u-theme-x:not([data-theme])', []],
      ['.u-theme-x:not([data-theme])', ['@scope ([data-theme="dark"]) to ([data-theme])']],
      ['.u-theme-x:not([data-theme])', ['@scope ([data-theme="contrast"]) to ([data-theme])']],
    ])
    expect(blocks.map((block) => block.colorScheme)).toEqual([undefined, undefined, undefined])
  })

  it('declares color schemes of a following provider only when colorSchemes was given', () => {
    const blocks = createNestedSetBlocks(
      'u-theme-x',
      settings({ colorSchemes: { dark: 'dark' } }, false),
      declared,
      'following'
    )
    expect(blocks.map((block) => block.colorScheme)).toEqual(['light', 'dark', undefined])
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
        '@scope (:root:not([data-theme])) to ([data-theme])',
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
      expect(blocks.map(({ declarations }) => declarations)).toEqual([{ '--u-a': '1' }, {}, {}])
    })

    it('adds the light choice with no attribute, and the dark one under a media rule, for system', () => {
      const system = settings({ switchKey: 'panel', defaultTheme: 'system' }, false)
      const blocks = createNestedSetBlocks('u-theme-x', system, whole, 'switch')
      expect(blocks.slice(-2)).toEqual([
        {
          selector: '.u-theme-x:not([data-theme])',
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
