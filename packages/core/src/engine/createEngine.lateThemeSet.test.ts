// @vitest-environment node
// What happens to a class that was made before the theme set of the page was registered (#344, #352).
// These are documented limits (docs/theme-conditions.md), not faults to fix here: what is remembered
// keeps the class and the rules of before the set, a component read as a selector at the top of a
// module among it, and a `target` is the way round that.
import { createCache, createMemorySheet } from '../cache'
import { at, createSchemeKey, createThemeNameKey, type ThemeSetScope } from '../style'
import { createEngine } from './createEngine'
import { prepareStyled } from './styledParts'

const style = { ...at(createSchemeKey('dark'), { outlineColor: 'red' }) }

const themeSet: ThemeSetScope = {
  attribute: 'data-theme',
  schemes: { light: 'light', dark: 'dark' },
  defaultName: 'light',
  system: undefined,
}

/** The media rule of a class made with no theme set: its guard looks at the scheme classes alone. */
const unguardedMedia = (className: string) =>
  `@media (prefers-color-scheme: dark){.${className}:where(:not(.p-scheme-light,.p-scheme-dark,.p-scheme-light *,.p-scheme-dark *)){outline-color:red;}}`

function setup() {
  const sheet = createMemorySheet()
  const cache = createCache({ prefix: 'p', sheet, hasDevChecks: false })
  const engine = createEngine({ space: 1 }, { cache, hasDevChecks: false })
  /** The text of the rules of the classes in `classNames`. */
  const readRules = (classNames: string) =>
    classNames
      .split(' ')
      .flatMap((name) => cache.getRules(name))
      .join('')
  const register = (scope: ThemeSetScope = themeSet) => cache.registerThemeSet(scope)
  return { sheet, cache, engine, readRules, register }
}

describe('a class made before the theme set of the page', () => {
  it('stays on a component, with its rules, while the same style made now has another', () => {
    const { cache, engine, readRules, register } = setup()
    const styler = engine.createStyler({}, [style])
    const before = styler.getClassName({})
    const rules = readRules(before)
    register()

    expect(styler.getClassName({})).toBe(before)
    expect(readRules(before)).toBe(rules)
    const now = cache.css(style)
    expect(now).not.toBe(before)
    expect(readRules(now)).toContain('[data-theme="dark"]')
  })

  it('has no rule for the attribute, and a media rule with no guard on it', () => {
    const { engine, readRules, register } = setup()
    const styler = engine.createStyler({}, [style])
    const before = styler.getClassName({})
    register()

    expect(readRules(before)).not.toContain('data-theme')
    expect(readRules(before)).toContain(unguardedMedia(before))
  })

  it('has the rules of the set on a component that is first used after it', () => {
    const { engine, readRules, register } = setup()
    const styler = engine.createStyler({}, [style])
    register()

    const className = styler.getClassName({})
    expect(readRules(className)).toContain('[data-theme="dark"]')
    expect(readRules(className)).not.toContain(unguardedMedia(className))
  })

  it('stays on a sheet entry', () => {
    const { engine, readRules, register } = setup()
    const sheet = engine.createSheet({ outline: style })
    const before = String(sheet.outline)
    register()

    expect(String(sheet.outline)).toBe(before)
    expect(readRules(before)).not.toContain('data-theme')
  })

  it('stays in the input memo of a component', () => {
    const { engine, readRules, register } = setup()
    const make = () =>
      engine.createStyler({ inputMemo: true }, [
        ({ isMarked }: { isMarked?: boolean }) => (isMarked ? style : {}),
      ] as never)
    const early = make()
    const before = early.getClassName({ isMarked: true })
    register()

    expect(early.getClassName({ isMarked: true })).toBe(before)
    expect(readRules(before)).not.toContain('data-theme')
    expect(readRules(make().getClassName({ isMarked: true }))).toContain('[data-theme="dark"]')
  })

  it('of when(name) has the rule of data-theme, not the one for a page with no attribute', () => {
    const { cache, engine, readRules, register } = setup()
    const named = { ...at(createThemeNameKey('light'), { outlineColor: 'red' }) }
    const styler = engine.createStyler({}, [named])
    const before = styler.getClassName({})
    register()

    expect(styler.getClassName({})).toBe(before)
    expect(readRules(before)).toContain('[data-theme="light"]')
    expect(readRules(before)).not.toContain(':not([data-theme]')
    expect(readRules(cache.css(named))).toContain(':not([data-theme],[data-theme] *)')
  })

  it('of when(name) has no rule for a set whose attribute has another name', () => {
    const { engine, readRules, register } = setup()
    const styler = engine.createStyler({}, [
      { ...at(createThemeNameKey('dark'), { outlineColor: 'red' }) },
    ])
    const before = styler.getClassName({})
    register({ ...themeSet, attribute: 'data-mode' })

    expect(readRules(styler.getClassName({}))).not.toContain('data-mode')
    expect(styler.getClassName({})).toBe(before)
  })
})

describe('a component read as a selector at the top of a module', () => {
  it('makes its class then, and keeps it with the set registered in its usual place', () => {
    const { engine, readRules, register } = setup()
    const box = prepareStyled(engine, 'div', {}, [style])
    // What a key of a style object does where a module defines it.
    const selector = `${box.statics}:hover &`
    register()

    const className = box.styler.getClassName({})
    expect(selector).toBe(`.${className}:hover &`)
    expect(readRules(className)).not.toContain('data-theme')
    expect(readRules(className)).toContain(unguardedMedia(className))
  })

  it('is read by its target, and compiles nothing, when it has one', () => {
    const { sheet, cache, engine, readRules, register } = setup()
    const rules = sheet.rules.length
    const classes = cache.registered.size
    const box = prepareStyled(engine, 'div', { target: 'my-box' }, [style])

    expect(`${box.statics}:hover &`).toBe('.my-box:hover &')
    expect(sheet.rules).toHaveLength(rules)
    expect(cache.registered.size).toBe(classes)

    register()
    expect(readRules(box.styler.getClassName({}))).toContain('[data-theme="dark"]')
    expect(box.target).toBe('my-box')
  })
})
