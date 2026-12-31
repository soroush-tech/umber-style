import { createCache, createPluginCache, withPlugins } from './cache'
import { createMemorySheet } from './sheets'
import { type Cache, type CacheOptions } from '../cacheTypes'
import { createConfiguredEngine, createEngine } from '../engine'
import { createStyleTag, extractPageStyles } from '../server'
import { keyframes } from '../sheet/keyframes'
import { alpha, type CachePlugin, markValue, type WebStyleObject } from '../style'
import { createLiveValue } from '../theme'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

/** Changes one declaration: a property that ends in `-left` ends in `-right`. */
const swap: CachePlugin = {
  name: 'swap',
  declaration: (property, value) =>
    typeof value === 'string' && property.endsWith('-left')
      ? [`${property.slice(0, -5)}-right`, value]
      : undefined,
}

/** Replaces one declaration with several: `padding` becomes its two sides; and `--gone` with none. */
const toSides: CachePlugin = {
  name: 'sides',
  declaration(property, value) {
    if (typeof value !== 'string') return undefined
    if (property === '--gone') return []
    return property === 'padding'
      ? [
          ['padding-left', value],
          ['padding-right', value],
        ]
      : undefined
  },
}

/**
 * Puts a declaration under a condition of the rule's selector: `margin-left` as it is under `:dir(ltr)`,
 * and as `margin-right` under `:dir(rtl)`; a marked value `side` gives each of its values under its own.
 */
const sides: CachePlugin = {
  name: 'dirs',
  conditions: [':dir(ltr)', ':dir(rtl)'],
  fallback: '@supports not selector(:dir(ltr))',
  declaration(property, value) {
    if (typeof value !== 'string') {
      if (value.mark !== 'side') return undefined
      return Object.entries(value.values).map(
        ([variant, text]) => [property, text, `:dir(${variant})`] as const
      )
    }
    if (property !== 'margin-left') return undefined
    return [
      [property, value, ':dir(ltr)'],
      ['margin-right', value, ':dir(rtl)'],
    ]
  },
}

/** A cache of the prefix `u` in memory, with no layers, and `plugins` as configure gives them. */
function setup(plugins: readonly CachePlugin[], options: CacheOptions = {}) {
  const sheet = createMemorySheet()
  const cache = createPluginCache({ prefix: 'u', sheet, hasLayers: false, ...options }, plugins)
  return { cache, sheet }
}

/** The rules a cache with `plugins` writes for `style`, with `.c` for its class. */
function rulesOf(plugins: readonly CachePlugin[], style: WebStyleObject): string[] {
  const { cache, sheet } = setup(plugins)
  const className = cache.css(style)
  return sheet.rules.map((rule) => rule.replaceAll(className, 'c'))
}

describe('a cache with plugins', () => {
  it('writes the declaration a plugin returns in place of the one it was given, and keeps the rest', () => {
    expect(rulesOf([swap], { marginLeft: 4, color: 'red' })).toEqual([
      '.c{margin-right:4px;color:red;}',
    ])
  })

  it('writes the several declarations a plugin returns, in order, and none for an empty list', () => {
    expect(rulesOf([toSides], { padding: 4, '--gone': '1px', color: 'red' })).toEqual([
      '.c{padding-left:4px;padding-right:4px;color:red;}',
    ])
  })

  it('gives each plugin what the one before it returned', () => {
    expect(rulesOf([toSides, swap], { padding: 4 })).toEqual([
      '.c{padding-right:4px;padding-right:4px;}',
    ])
  })

  it('gives a plugin the property as CSS writes it and the value as text, and each fallback and prefixed form', () => {
    const seen = new Set<string>()
    const record: CachePlugin = {
      name: 'record',
      declaration: (property, value) => void seen.add(`${property}:${String(value)}`),
    }
    setup([record]).cache.css({
      marginLeft: 4,
      transitionDuration: 200,
      color: alpha('#ff0000', 0.5),
      userSelect: 'none',
      width: 'stretch',
    })
    expect([...seen]).toEqual(
      expect.arrayContaining([
        'margin-left:4px',
        'transition-duration:200ms',
        'color:rgba(255, 0, 0, 0.5)',
        'color:color-mix(in srgb, #ff0000 50%, transparent)',
        '-webkit-user-select:none',
        'user-select:none',
        'width:-moz-available',
        'width:stretch',
      ])
    )
  })

  it('writes a declaration under a condition in a rule of its own, and the default one under the fallback too', () => {
    expect(rulesOf([sides], { marginLeft: 4, color: 'red' })).toEqual([
      '.c{color:red;}',
      '.c:dir(ltr){margin-left:4px;}',
      '.c:dir(rtl){margin-right:4px;}',
      '@supports not selector(:dir(ltr)){.c{margin-left:4px;}}',
    ])
    expect(rulesOf([sides], { marginLeft: 4 })).toEqual([
      '.c:dir(ltr){margin-left:4px;}',
      '.c:dir(rtl){margin-right:4px;}',
      '@supports not selector(:dir(ltr)){.c{margin-left:4px;}}',
    ])
  })

  it('writes no fallback for a plugin that has none, and a conditional rule for each condition it gives', () => {
    const plain: CachePlugin = { ...sides, name: 'plain', fallback: undefined }
    expect(rulesOf([plain], { marginLeft: 4 })).toEqual([
      '.c:dir(ltr){margin-left:4px;}',
      '.c:dir(rtl){margin-right:4px;}',
    ])
  })

  it('writes the conditions of state, nested, at-rule and pseudo-element rules the same way', () => {
    expect(
      rulesOf([sides], {
        '&:hover': { marginLeft: 1 },
        '@media (min-width: 1px)': { marginLeft: 2 },
        '&::before, & > i': { marginLeft: 3 },
      })
    ).toEqual([
      '.c:hover:dir(ltr){margin-left:1px;}',
      '.c:hover:dir(rtl){margin-right:1px;}',
      '@supports not selector(:dir(ltr)){.c:hover{margin-left:1px;}}',
      '@media (min-width: 1px){.c:dir(ltr){margin-left:2px;}}',
      '@media (min-width: 1px){.c:dir(rtl){margin-right:2px;}}',
      '@media (min-width: 1px){@supports not selector(:dir(ltr)){.c{margin-left:2px;}}}',
      '.c:dir(ltr)::before,.c > i:dir(ltr){margin-left:3px;}',
      '.c:dir(rtl)::before,.c > i:dir(rtl){margin-right:3px;}',
      '@supports not selector(:dir(ltr)){.c::before,.c > i{margin-left:3px;}}',
    ])
  })

  it('puts the condition before the pseudo-element of a part, past parentheses and brackets', () => {
    expect(rulesOf([sides], { '&:not([a="::"])::after': { marginLeft: 1 } })).toContain(
      '.c:not([a="::"]):dir(ltr)::after{margin-left:1px;}'
    )
  })

  it('adds the condition a later plugin gives to the one the declaration has', () => {
    const more: CachePlugin = {
      name: 'more',
      declaration: (property, value) =>
        property === 'margin-right' && typeof value === 'string'
          ? [property, value, ':hover']
          : undefined,
    }
    expect(rulesOf([sides, more], { marginLeft: 4 })).toContain(
      '.c:dir(rtl):hover{margin-right:4px;}'
    )
  })

  it('carries a marked value to the plugins, each of its values written as text, and writes nothing that no plugin reads', () => {
    expect(
      rulesOf([sides], { marginTop: markValue('side', { ltr: 2, rtl: '4em' }) as never })
    ).toEqual([
      '.c:dir(ltr){margin-top:2px;}',
      '.c:dir(rtl){margin-top:4em;}',
      '@supports not selector(:dir(ltr)){.c{margin-top:2px;}}',
    ])
    expect(rulesOf([sides], { marginTop: markValue('side', { rtl: 4 }) as never })).toEqual([
      '.c:dir(rtl){margin-top:4px;}',
    ])
    expect(
      rulesOf([sides], { color: 'red', marginTop: markValue('other', { a: 1 }) as never })
    ).toEqual(['.c{color:red;}'])
    expect(
      rulesOf([], { color: 'red', marginTop: markValue('side', { ltr: 1 }) as never })
    ).toEqual(['.c{color:red;}'])
  })

  it('carries a marked value to the plugins as the values it was given, with nothing more', () => {
    const seen: unknown[] = []
    const record: CachePlugin = {
      name: 'record',
      declaration: (_p, value) => void seen.push(value),
    }
    rulesOf([record], { marginTop: markValue('side', { ltr: 2, rtl: '4em' }) as never })
    expect(seen[0]).toEqual({ mark: 'side', values: { ltr: '2px', rtl: '4em' } })
  })

  describe('a marked value with a handler', () => {
    /** Writes a marked value `side` as the plugin `sides` does, and a marked value `same` as one plain declaration. */
    const handler: CachePlugin = {
      name: 'handler',
      conditions: [':dir(ltr)', ':dir(rtl)'],
      fallback: '@supports not selector(:dir(ltr))',
      declaration(property, value) {
        if (typeof value === 'string') return undefined
        if (value.mark === 'same') return [property, value.values.value]
        return value.mark === 'side' ? sides.declaration(property, value, '') : undefined
      },
    }
    const side = (values: Record<string, string | number>) =>
      markValue('side', values, handler) as never

    it('is asked when no plugin is configured, and writes under conditions, with the fallback', () => {
      expect(rulesOf([], { color: 'red', marginTop: side({ ltr: 2, rtl: 4 }) })).toEqual([
        '.c{color:red;}',
        '.c:dir(ltr){margin-top:2px;}',
        '.c:dir(rtl){margin-top:4px;}',
        '@supports not selector(:dir(ltr)){.c{margin-top:2px;}}',
      ])
    })

    it('writes a plain declaration, and one for each property of the rule, with the fallback once', () => {
      const same = markValue('same', { value: 3 }, handler) as never
      expect(
        rulesOf([], { left: same, marginTop: side({ ltr: 2 }), top: side({ ltr: 1 }) })
      ).toEqual([
        '.c{left:3px;}',
        '.c:dir(ltr){margin-top:2px;top:1px;}',
        '@supports not selector(:dir(ltr)){.c{margin-top:2px;top:1px;}}',
      ])
    })

    it('writes in a nested selector, and when a plugin is configured that does not read the mark', () => {
      expect(rulesOf([swap], { '&:hover': { marginTop: side({ rtl: 4 }) } })).toEqual([
        '.c:hover:dir(rtl){margin-top:4px;}',
      ])
    })

    it('is not asked when a plugin reads the mark', () => {
      expect(rulesOf([sides], { marginTop: side({ ltr: 2, rtl: 4 }) })).toEqual([
        '.c:dir(ltr){margin-top:2px;}',
        '.c:dir(rtl){margin-top:4px;}',
        '@supports not selector(:dir(ltr)){.c{margin-top:2px;}}',
      ])
    })

    it('reports a value that its handler does not read either, and writes nothing', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { cache, sheet } = setup([], { hasDevChecks: true })
      const className = cache.css({
        color: 'red',
        marginTop: markValue('other', { a: 1 }, handler) as never,
      })
      expect(sheet.rules).toEqual([`.${cache.css({ color: 'red' })}{color:red;}`])
      expect(String(error.mock.calls[0][0])).toContain(`"margin-top" in .${className}`)
      error.mockRestore()
    })
  })

  describe('a marked value that no plugin reads, with the development checks', () => {
    const style = { marginTop: markValue('side', { ltr: 2 }) as never, color: 'red' }

    /** The rules a cache with the checks on or off writes for `style`, and what it reported with `console.error`. */
    function run(
      plugins: readonly CachePlugin[],
      hasDevChecks: boolean,
      given: WebStyleObject = style
    ) {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { cache, sheet } = setup(plugins, { hasDevChecks })
      const className = cache.css(given)
      cache.css(given)
      const messages = error.mock.calls.map((call) => String(call[0]).replaceAll(className, 'c'))
      error.mockRestore()
      return { rules: sheet.rules.map((rule) => rule.replaceAll(className, 'c')), messages }
    }

    it('reports it with console.error, once, naming the property and the mark, with no plugin', () => {
      const { rules, messages } = run([], true)
      expect(rules).toEqual(['.c{color:red;}'])
      expect(messages).toEqual([
        '[u] "margin-top" in .c is a "side" value that no plugin reads, so nothing is written for it. No plugin in configure({ plugins }) reads it.',
      ])
    })

    it('reports it when a plugin is configured that does not read the mark', () => {
      const { rules, messages } = run([swap], true, {
        transform: markValue('other', { ltr: 'none' }) as never,
        color: 'red',
      })
      expect(rules).toEqual(['.c{color:red;}'])
      expect(messages).toEqual([
        '[u] "transform" in .c is a "other" value that no plugin reads, so nothing is written for it. No plugin in configure({ plugins }) reads it.',
      ])
    })

    it('reports it in development with no page, as a server render has none, by default', () => {
      vi.stubEnv('NODE_ENV', 'development')
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { cache } = setup([])
      expect(cache.hasDevChecks).toBe(true)
      cache.css(style)
      expect(error).toHaveBeenCalledTimes(1)
      vi.stubEnv('NODE_ENV', 'production')
      expect(setup([]).cache.hasDevChecks).toBe(false)
      error.mockRestore()
    })

    it('reports nothing when a plugin reads it, and nothing without the development checks', () => {
      expect(
        run([sides], true, { marginTop: markValue('side', { ltr: 2 }) as never }).messages
      ).toEqual([])
      const off = run([], false)
      expect(off.messages).toEqual([])
      expect(off.rules).toEqual(['.c{color:red;}'])
    })

    it('reports once for each property of each rule', () => {
      const { messages } = run([], true, {
        marginTop: markValue('side', { ltr: 2 }) as never,
        marginBottom: markValue('side', { ltr: 2 }) as never,
        color: 'red',
        '&:hover': { marginTop: markValue('side', { ltr: 2 }) as never },
      })
      expect(messages).toHaveLength(3)
    })
  })

  it('is given the selector of the rule the declaration is written in, at any nesting', () => {
    const seen = new Set<string>()
    const record: CachePlugin = {
      name: 'record',
      declaration: (property, _value, selector) => void seen.add(`${selector} ${property}`),
    }
    const { cache } = setup([record])
    const className = cache.css({
      color: 'red',
      '&:hover': { color: 'blue', '[dir=rtl] &': { color: 'green' } },
    })
    cache.compileGlobal({ 'html, body': { margin: 0 } })
    // The class is compiled for its name with `&`, then for its rules with its own selector.
    const named = new Set([...seen].map((each) => each.replaceAll(`.${className}`, '&')))
    expect([...named]).toEqual([
      '& color',
      '&:hover color',
      '[dir=rtl] &:hover color',
      'html,body margin',
    ])
  })

  it('names the class from the rules as written, and with no plugin as createCache does', () => {
    const style = { marginLeft: 4, color: 'red' }
    const plain = createCache({ prefix: 'u', sheet: createMemorySheet(), hasLayers: false })
    const none = setup([])
    expect(none.cache.css(style)).toBe(plain.css(style))
    expect(none.cache.extract().css).toBe(plain.extract().css)
    expect(setup([sides]).cache.css(style)).not.toBe(plain.css(style))
    expect(setup([sides]).cache.css(style)).not.toBe(setup([swap]).cache.css(style))
  })

  it('runs the plugins on a sheet entry and on what a class name merges', () => {
    const { cache, sheet } = setup([swap])
    const entry = cache.createEntry({ marginLeft: 1 })
    const className = cache.css(entry)
    expect(sheet.rules).toEqual([`.${className}{margin-right:1px;}`])
    const merged = cache.css(className, { color: 'red' })
    expect(sheet.rules.at(-1)).toBe(`.${merged}{margin-right:1px;color:red;}`)
  })

  it('runs the plugins on global rules, whose selectors take the conditions', () => {
    const { cache } = setup([sides])
    expect(cache.compileGlobal({ 'html, body': { marginLeft: 0 } }).rules).toEqual([
      'html:dir(ltr),body:dir(ltr){margin-left:0;}',
      'html:dir(rtl),body:dir(rtl){margin-right:0;}',
      '@supports not selector(:dir(ltr)){html,body{margin-left:0;}}',
    ])
  })

  it('remembers a class by its contents with the plugins applied', () => {
    const { cache, sheet } = setup([swap], { hasStyleMemo: true })
    const first = cache.css({ marginLeft: 3 })
    expect(cache.css({ marginLeft: 3 })).toBe(first)
    expect(cache.css({ marginLeft: 3 })).toBe(first)
    expect(sheet.rules).toEqual([`.${first}{margin-right:3px;}`])
  })

  it('stamps the names of its plugins in its options, and leaves the stamp as it was with none', () => {
    expect(setup([swap, toSides]).cache.fingerprint).toMatch(/;g=swap%2Csides$/)
    expect(setup([]).cache.fingerprint).toBe(
      createCache({ prefix: 'u', hasLayers: false }).fingerprint
    )
  })
})

describe('the order of a rule whose declarations plugins put under conditions', () => {
  /** The rules of `style` without the class of `.c`, the fallback left out. */
  const conditionRules = (style: WebStyleObject) =>
    rulesOf([sides], style).filter((rule) => !rule.startsWith('@supports'))

  it('writes a later declaration of the same family under each condition too, after the earlier one', () => {
    expect(rulesOf([sides], { marginLeft: 1, margin: 0, color: 'red' })).toEqual([
      '.c{margin:0;color:red;}',
      '.c:dir(ltr){margin-left:1px;margin:0;}',
      '.c:dir(rtl){margin-right:1px;margin:0;}',
      '@supports not selector(:dir(ltr)){.c{margin-left:1px;margin:0;}}',
    ])
  })

  it('leaves an earlier declaration, and one of another family, in the rule alone', () => {
    expect(conditionRules({ marginTop: 2, marginLeft: 1, padding: 3, '--margin': 4 })).toEqual([
      '.c{margin-top:2px;padding:3px;--margin:4;}',
      '.c:dir(ltr){margin-left:1px;}',
      '.c:dir(rtl){margin-right:1px;}',
    ])
  })

  it('writes it only under the conditions that hold its family', () => {
    const style = { margin: markValue('side', { rtl: 9 }), marginTop: 4 } as never
    expect(rulesOf([sides], style)).toEqual([
      '.c{margin-top:4px;}',
      '.c:dir(rtl){margin:9px;margin-top:4px;}',
    ])
  })

  it('knows the families whose names do not start with the same word, a vendor prefix, a custom property and all', () => {
    const side = (value: string) => markValue('side', { rtl: value }) as never
    const read = (style: WebStyleObject) => rulesOf([sides], style)[1]
    expect(read({ inset: side('1px'), left: 0, color: 'red' })).toBe(
      '.c:dir(rtl){inset:1px;left:0;}'
    )
    expect(read({ lineHeight: side('2'), font: '10px serif' })).toBe(
      '.c:dir(rtl){line-height:2;font:10px serif;}'
    )
    expect(read({ WebkitMarginStart: side('1px'), margin: 0 })).toBe(
      '.c:dir(rtl){-webkit-margin-start:1px;margin:0;}'
    )
    expect(read({ '--edge': side('1px'), '--edge-top': '2px', color: 'red' } as never)).toBe(
      '.c:dir(rtl){--edge:1px;}'
    )
    expect(read({ color: side('red'), all: 'unset' } as never)).toBe(
      '.c:dir(rtl){color:red;all:unset;}'
    )
  })
})

describe('an animation under a cache with plugins', () => {
  it('is written as it is, and under another name for a condition whose steps differ; a class names each under its condition', () => {
    const slide = keyframes({ from: { marginLeft: 10, opacity: 0 } }, { label: 'slide' })
    const { cache, sheet } = setup([sides])
    const className = cache.css({ animation: `${slide} 1s` })
    const [base, other] = sheet.rules.filter((rule) => rule.startsWith('@keyframes'))
    expect(base).toBe(`@keyframes ${slide}{0%{margin-left:10px;opacity:0;}}`)
    const otherName = other.slice('@keyframes '.length, other.indexOf('{'))
    expect(otherName).toMatch(new RegExp(`^${slide}-[0-9a-z]+$`))
    expect(other).toBe(`@keyframes ${otherName}{0%{margin-right:10px;opacity:0;}}`)
    expect(sheet.rules.filter((rule) => rule.includes(className))).toEqual([
      `.${className}:dir(ltr){animation:${slide} 1s;}`,
      `.${className}:dir(rtl){animation:${otherName} 1s;}`,
      `@supports not selector(:dir(ltr)){.${className}{animation:${slide} 1s;}}`,
    ])
    expect(cache.getAnimations(className)).toEqual([slide])
  })

  it('keeps one name, and a class one declaration, when the steps are the same under every condition', () => {
    const fade = keyframes({ to: { opacity: 1 } }, { label: 'fade' })
    const { cache, sheet } = setup([sides])
    const className = cache.css({ animationName: fade, animationDuration: 200 })
    expect(sheet.rules).toEqual([
      `@keyframes ${fade}{100%{opacity:1;}}`,
      `.${className}{animation-name:${fade};animation-duration:200ms;}`,
    ])
  })

  it('leaves out the conditional declarations of a plugin with no conditions, and keeps one name', () => {
    const slide = keyframes({ to: { marginLeft: 5, opacity: 1 } }, { label: 'loose' })
    const loose: CachePlugin = { ...sides, name: 'loose', conditions: undefined }
    const { cache, sheet } = setup([loose])
    cache.insertKeyframes(slide)
    expect(sheet.rules).toEqual([`@keyframes ${slide}{100%{opacity:1;}}`])
  })

  it('makes the names of an animation again after the declared values of the tokens change, with value repair', () => {
    const slide = keyframes({ from: { marginLeft: 'var(--u-x)px' } }, { label: 'gap' })
    const { cache } = setup([sides], { hasValueRepair: true })
    const first = cache.css({ animation: `${slide} 1s` })
    cache.registerValues(() => ({ '--u-x': '4px' }))
    expect(cache.css({ animation: `${slide} 2s` })).not.toBe(first)
  })
})

describe('the plugins of the default style', () => {
  it('are given to the cache the engine of configure makes, and to a cache it works over', () => {
    const engine = createConfiguredEngine({ prefix: 'u', plugins: [swap], hasDevChecks: false })
    const className = engine.css({ marginLeft: 1 })
    expect(engine.cache.extract().css).toContain(`.${className}{margin-right:1px;}`)
    expect(engine.cache.fingerprint).toContain(';g=swap')

    const other = createCache({ prefix: 'p', sheet: createMemorySheet(), hasLayers: false })
    const over = engine.withCache(other)
    const provided = over.css({ marginLeft: 2 })
    expect(other.extract().css).toBe(`.${provided}{margin-right:2px;}`)
    // The cache itself, outside the default style, writes as it was made.
    expect(other.css({ paddingLeft: 3 })).toBe(other.css({ paddingLeft: 3 }))
    expect(other.extract().css).toContain('padding-left:3px;')
    expect(other.fingerprint).not.toContain('g=')
  })

  it('are given to the cache of configure, and an engine of no configure has none', () => {
    const given = createCache({ prefix: 'g', sheet: createMemorySheet(), hasLayers: false })
    const engine = createConfiguredEngine({ cache: given, plugins: [swap], hasDevChecks: false })
    expect(engine.css({ marginLeft: 1 })).toBe(engine.css({ marginLeft: 1 }))
    expect(given.extract().css).toContain('margin-right:1px;')
    const plain = createEngine({}, { prefix: 'n', hasDevChecks: false })
    plain.css({ marginLeft: 1 })
    expect(plain.cache.extract().css).toContain('margin-left:1px;')
  })

  it('keep the style options a view asks for, and give the same view for the same plugins', () => {
    const { cache, sheet } = setup([])
    const view = withPlugins(cache, { hasVendorPrefixes: false }, [swap])
    expect(withPlugins(cache, { hasVendorPrefixes: false }, [swap])).not.toBe(view)
    const plugins = [swap]
    const same = withPlugins(cache, { hasVendorPrefixes: false }, plugins)
    expect(withPlugins(cache, { hasVendorPrefixes: false }, plugins)).toBe(same)
    expect(withPlugins(cache, { hasVendorPrefixes: true }, plugins)).not.toBe(same)
    same.css({ marginLeft: 1, userSelect: 'none' })
    expect(sheet.rules.at(-1)).toMatch(/\{margin-right:1px;user-select:none;\}$/)
    // The plugins of the cache itself, with its own style options, are the cache.
    const own = createPluginCache({ prefix: 'o', sheet: createMemorySheet() }, plugins)
    expect(withPlugins(own, {}, plugins)).toBe(own)
    expect(own.withStyleOptions({ hasValueRepair: true })).toBe(
      withPlugins(own, { hasValueRepair: true }, plugins)
    )
  })

  it('give a cache that createCache did not make the style options alone', () => {
    const own = createCache({ prefix: 'f', sheet: createMemorySheet() })
    const foreign: Cache = { ...own }
    const view = withPlugins(foreign, { hasValueRepair: true }, [swap])
    expect(view).toBe(own.withStyleOptions({ hasValueRepair: true }))
  })
})

describe('a server render and the browser of the default style with plugins', () => {
  /** The calls of a page: a class with an animation, and global rules. */
  function renderPage() {
    const engine = createConfiguredEngine({
      prefix: 'u',
      plugins: [sides],
      hasDevChecks: false,
      serverTheme: { space: [0, 4] },
    })
    const slide = keyframes({ from: { marginLeft: 8 } }, { label: 'move' })
    engine.insertGlobal({ body: { marginLeft: engine.refs.space[1] } })
    const box = engine.css({ marginLeft: 4, color: 'red', animation: `${slide} 1s` })
    return { engine, html: `<p class="${box}">x</p>` }
  }

  it('agree: the browser reads the rules the server wrote and writes none of them again', () => {
    vi.stubGlobal('document', undefined)
    const { engine: server, html } = renderPage()
    vi.unstubAllGlobals()
    const page = extractPageStyles(server.cache, html)
    expect(page.css).toContain(':dir(rtl){margin-right:4px;animation:move-')
    expect(page.css).toContain('body:dir(rtl){margin-right:var(--u-space-1);}')
    expect(page.css).toContain('{0%{margin-right:8px;}}')
    document.head.innerHTML = page.tag
    document.body.innerHTML = html
    const { engine: browser, html: again } = renderPage()
    expect(again).toBe(html)
    expect(browser.cache.extract().css).not.toContain('margin')
  })

  it('throws in the browser when its plugins differ from those the server stamped', () => {
    const server = createPluginCache({ prefix: 'u', sheet: createMemorySheet() }, [swap])
    server.css({ marginLeft: 1 })
    document.head.innerHTML = createStyleTag(server)
    const browser = createCache({ prefix: 'u', sheet: createMemorySheet() })
    expect(() => browser.css({ marginLeft: 1 })).toThrow(
      /Differing options: plugins \(server: swap, browser: \)\./
    )
  })
})

describe('plugins given for a cache that no copy of the core made', () => {
  /** A cache of the shape of one, with no view maker. */
  const makeForeign = (): Cache => ({
    ...createCache({ prefix: 'fw', sheet: createMemorySheet() }),
  })

  it('warn once in development, with the names of the plugins, and leave the style options alone applied', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const foreign = makeForeign()
    withPlugins(foreign, {}, [swap, toSides])
    withPlugins(foreign, {}, [swap])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toMatch(/^\[fw\] The cache given to configure .*\(swap, sides\)/)
  })

  it('do not warn without plugins, nor in production', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubEnv('NODE_ENV', 'development')
    withPlugins(makeForeign(), {}, [])
    vi.stubEnv('NODE_ENV', 'production')
    withPlugins(makeForeign(), {}, [swap])
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('a live value in a marked value', () => {
  it('is given to a plugin as its reference, with no unit added', () => {
    const seen: unknown[] = []
    const read: CachePlugin = {
      name: 'read',
      declaration(property, value) {
        if (typeof value === 'string') return undefined
        seen.push(value.values)
        return [property, value.values.ltr]
      },
    }
    const live = createLiveValue('--p-value-a', 10, 'px')
    const engine = createConfiguredEngine({ prefix: 'p', plugins: [read] })
    engine.css({
      marginTop: markValue('side', { ltr: live as unknown as number, rtl: 4 }) as never,
    })
    expect(seen.at(-1)).toEqual({ ltr: 'var(--p-value-a, 10px)', rtl: '4px' })
  })
})
