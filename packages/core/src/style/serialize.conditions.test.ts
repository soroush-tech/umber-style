import { compileRules } from './serialize'
import { createSchemeKey, createThemeKey, createThemeNameKey, type ThemeSetScope } from './scope'

const scoping = { prefix: 'u', hasScope: true }
const fallback = { prefix: 'u', hasScope: false }
const GUARD = ':where(:not(.u-scheme-light,.u-scheme-dark,.u-scheme-light *,.u-scheme-dark *))'

describe('compileRules with a theme condition', () => {
  const style = { border: 'none', [createThemeKey('u-theme-d')]: { border: '1px solid white' } }

  it('writes a scoped rule that stops at the next boundary, after the base rule', () => {
    expect(compileRules('.c', style, true, scoping)).toEqual([
      '.c{border:none;}',
      '@scope (.u-theme-d) to (.u-boundary){.c{border:1px solid white;}}',
    ])
  })

  it('uses the default scoping and prefix when none is given', () => {
    expect(compileRules('.c', style)[1]).toBe(
      '@scope (.u-theme-d) to (.css-boundary){.c{border:1px solid white;}}'
    )
  })

  it('keeps nested selectors and at-rules inside the one scoped rule', () => {
    const nested = {
      [createThemeKey('u-theme-d')]: {
        color: 'red',
        '&:hover': { color: 'blue' },
        '@media (min-width: 10px)': { color: 'green' },
      },
    }
    expect(compileRules('.c', nested, true, scoping)).toEqual([
      '@scope (.u-theme-d) to (.u-boundary){.c{color:red;}.c:hover{color:blue;}@media (min-width: 10px){.c{color:green;}}}',
    ])
  })

  it('works inside a selector and inside an at-rule', () => {
    const inner = { [createThemeKey('u-theme-d')]: { color: 'red' } }
    expect(compileRules('.c', { '&:hover': inner }, true, scoping)).toEqual([
      '@scope (.u-theme-d) to (.u-boundary){.c:hover{color:red;}}',
    ])
    expect(compileRules('.c', { '@media print': inner }, true, scoping)).toEqual([
      '@media print{@scope (.u-theme-d) to (.u-boundary){.c{color:red;}}}',
    ])
  })

  it('writes nothing for an empty condition', () => {
    expect(compileRules('.c', { [createThemeKey('x')]: { color: null } }, true, scoping)).toEqual(
      []
    )
  })

  it('writes the descendant form without hasScope, for every part of a selector list', () => {
    expect(compileRules('.c', style, true, fallback)).toEqual([
      '.c{border:none;}',
      ':where(.u-theme-d) .c{border:1px solid white;}',
    ])
    const list = { '&:hover, &:focus': { [createThemeKey('u-theme-d')]: { color: 'red' } } }
    expect(compileRules('.c', list, true, fallback)).toEqual([
      ':where(.u-theme-d) .c:hover,:where(.u-theme-d) .c:focus{color:red;}',
    ])
  })
})

describe('compileRules with a scheme condition', () => {
  const style = {
    [createSchemeKey('dark')]: { boxShadow: 'none', '&::before': { content: '"x"' } },
  }

  it('writes the scoped rule from the scheme marker to the next one, and the guarded system rule', () => {
    expect(compileRules('.c', style, true, scoping)).toEqual([
      '@scope (.u-scheme-dark) to (.u-scheme-light,.u-scheme-dark){.c{box-shadow:none;}.c::before{content:"x";}}',
      `@media (prefers-color-scheme: dark){.c${GUARD}{box-shadow:none;}.c${GUARD}::before{content:"x";}}`,
    ])
  })

  it('writes the descendant form and the guarded system rule without hasScope', () => {
    expect(
      compileRules('.c', { [createSchemeKey('light')]: { opacity: 0.5 } }, true, fallback)
    ).toEqual([
      ':where(.u-scheme-light) .c{opacity:0.5;}',
      `@media (prefers-color-scheme: light){.c${GUARD}{opacity:0.5;}}`,
    ])
  })

  it('writes nothing for an empty condition', () => {
    expect(compileRules('.c', { [createSchemeKey('dark')]: {} }, true, scoping)).toEqual([])
  })
})

describe('compileRules with a name condition', () => {
  const key = createThemeNameKey('dark')
  const style = {
    border: 'none',
    [key]: { border: '1px solid white', '&:hover': { color: 'red' } },
  }
  const NO_ATTRIBUTE = ':where(:not([data-theme],[data-theme] *))'
  const fixed: ThemeSetScope = {
    attribute: 'data-theme',
    schemes: { light: 'light', dark: 'dark' },
    defaultName: 'light',
    system: undefined,
  }
  const system: ThemeSetScope = {
    ...fixed,
    defaultName: undefined,
    system: { light: 'light', dark: 'dark' },
  }

  it('writes the scope from the nearest attribute to the next attribute, with no set known', () => {
    expect(compileRules('.c', style, true, scoping)).toEqual([
      '.c{border:none;}',
      '@scope ([data-theme="dark"]) to ([data-theme]){.c{border:1px solid white;}.c:hover{color:red;}}',
    ])
  })

  it('writes the descendant form without hasScope', () => {
    expect(compileRules('.c', { [key]: { color: 'red' } }, true, fallback)).toEqual([
      ':where([data-theme="dark"]) .c{color:red;}',
    ])
  })

  it('reads the attribute of the set', () => {
    const scopedBy = { ...scoping, themeSet: { ...fixed, attribute: 'data-mode' } }
    expect(compileRules('.c', { [key]: { color: 'red' } }, true, scopedBy)[0]).toBe(
      '@scope ([data-mode="dark"]) to ([data-mode]){.c{color:red;}}'
    )
  })

  it('adds the page default for a page with a fixed default: its name matches with no attribute', () => {
    const light = createThemeNameKey('light')
    const set = { ...scoping, themeSet: fixed }
    expect(compileRules('.c', { [light]: { color: 'red' } }, true, set)).toEqual([
      '@scope ([data-theme="light"]) to ([data-theme]){.c{color:red;}}',
      `.c${NO_ATTRIBUTE}{color:red;}`,
    ])
    expect(compileRules('.c', { [key]: { color: 'red' } }, true, set)).toEqual([
      '@scope ([data-theme="dark"]) to ([data-theme]){.c{color:red;}}',
    ])
  })

  it('adds the system choices for a page whose default is system', () => {
    const set = { ...scoping, themeSet: system }
    expect(compileRules('.c', { [key]: { color: 'red' } }, true, set)).toEqual([
      '@scope ([data-theme="dark"]) to ([data-theme]){.c{color:red;}}',
      `@media (prefers-color-scheme: dark){.c${NO_ATTRIBUTE}{color:red;}}`,
    ])
    expect(
      compileRules('.c', { [createThemeNameKey('light')]: { color: 'red' } }, true, set)
    ).toEqual([
      '@scope ([data-theme="light"]) to ([data-theme]){.c{color:red;}}',
      `@media not (prefers-color-scheme: dark){.c${NO_ATTRIBUTE}{color:red;}}`,
    ])
    expect(
      compileRules('.c', { [createThemeNameKey('contrast')]: { color: 'red' } }, true, set)
    ).toEqual(['@scope ([data-theme="contrast"]) to ([data-theme]){.c{color:red;}}'])
  })

  it('writes nothing for an empty condition', () => {
    const set = { ...scoping, themeSet: fixed }
    expect(compileRules('.c', { [key]: { color: null } }, true, set)).toEqual([])
  })
})

describe('compileRules with a scheme condition in a page with a theme set', () => {
  const dark = createSchemeKey('dark')
  const GUARD_ATTRIBUTE =
    ':where(:not(.u-scheme-light,.u-scheme-dark,.u-scheme-light *,.u-scheme-dark *,[data-theme],[data-theme] *))'
  const base: ThemeSetScope = {
    attribute: 'data-theme',
    schemes: { light: 'light', dark: 'dark', night: 'dark' },
    defaultName: 'light',
    system: undefined,
  }
  const system: ThemeSetScope = {
    ...base,
    defaultName: undefined,
    system: { light: 'light', dark: 'dark' },
  }

  it('matches every name of the scheme through the attribute, and stops at an attribute or a marker', () => {
    const set = { ...scoping, themeSet: base }
    expect(compileRules('.c', { [dark]: { boxShadow: 'none' } }, true, set)).toEqual([
      '@scope (.u-scheme-dark) to (.u-scheme-light,.u-scheme-dark,[data-theme]){.c{box-shadow:none;}}',
      '@scope ([data-theme="dark"],[data-theme="night"]) to (.u-scheme-light,.u-scheme-dark,[data-theme]){.c{box-shadow:none;}}',
    ])
  })

  it('follows the system preference only while there is no attribute, for a default of system', () => {
    const set = { ...scoping, themeSet: system }
    expect(compileRules('.c', { [dark]: { boxShadow: 'none' } }, true, set)).toEqual([
      '@scope (.u-scheme-dark) to (.u-scheme-light,.u-scheme-dark,[data-theme]){.c{box-shadow:none;}}',
      '@scope ([data-theme="dark"],[data-theme="night"]) to (.u-scheme-light,.u-scheme-dark,[data-theme]){.c{box-shadow:none;}}',
      `@media (prefers-color-scheme: dark){.c${GUARD_ATTRIBUTE}{box-shadow:none;}}`,
    ])
  })

  it('shows the scheme of the default name with no attribute, and never the system preference, for a fixed default', () => {
    const set = { ...scoping, themeSet: base }
    expect(compileRules('.c', { [createSchemeKey('light')]: { opacity: 1 } }, true, set)).toEqual([
      '@scope (.u-scheme-light) to (.u-scheme-light,.u-scheme-dark,[data-theme]){.c{opacity:1;}}',
      '@scope ([data-theme="light"]) to (.u-scheme-light,.u-scheme-dark,[data-theme]){.c{opacity:1;}}',
      `.c${GUARD_ATTRIBUTE}{opacity:1;}`,
    ])
  })

  it('writes no attribute rule for a scheme that no name has, and none for a default with no scheme', () => {
    const none: ThemeSetScope = { ...base, schemes: { light: 'light' }, defaultName: 'brand' }
    const set = { ...scoping, themeSet: none }
    expect(compileRules('.c', { [dark]: { boxShadow: 'none' } }, true, set)).toEqual([
      '@scope (.u-scheme-dark) to (.u-scheme-light,.u-scheme-dark,[data-theme]){.c{box-shadow:none;}}',
    ])
    const unknown: ThemeSetScope = { ...base, defaultName: undefined }
    expect(
      compileRules('.c', { [dark]: { boxShadow: 'none' } }, true, { ...scoping, themeSet: unknown })
    ).toHaveLength(2)
  })

  it('writes the descendant forms without hasScope', () => {
    const set = { ...fallback, themeSet: system }
    expect(compileRules('.c', { [dark]: { boxShadow: 'none' } }, true, set)).toEqual([
      ':where(.u-scheme-dark) .c{box-shadow:none;}',
      ':where([data-theme="dark"],[data-theme="night"]) .c{box-shadow:none;}',
      `@media (prefers-color-scheme: dark){.c${GUARD_ATTRIBUTE}{box-shadow:none;}}`,
    ])
  })

  it('writes nothing for an empty condition', () => {
    const set = { ...scoping, themeSet: base }
    expect(compileRules('.c', { [dark]: {} }, true, set)).toEqual([])
  })
})

describe('compileRules with a condition in a page that marks elements `system`', () => {
  const scoping = { prefix: 'u', hasScope: true }
  const themeSet: ThemeSetScope = {
    attribute: 'data-theme',
    schemes: { light: 'light', dark: 'dark' },
    defaultName: 'light',
    system: undefined,
    follow: { light: 'light', dark: 'dark' },
  }
  const set = { ...scoping, themeSet }
  const marked = (query: string) =>
    `@media ${query}{@scope ([data-theme="system"]) to ([data-theme]){.c{opacity:1;}}}`

  it('applies when(name) under the mark for the preference that shows the name', () => {
    const rules = (name: string) =>
      compileRules('.c', { [createThemeNameKey(name)]: { opacity: 1 } }, true, set)
    expect(rules('dark')).toContain(marked('(prefers-color-scheme: dark)'))
    expect(rules('light')).toContain(marked('not (prefers-color-scheme: dark)'))
    expect(rules('contrast').join('')).not.toContain('system')
  })

  it('applies whenScheme under the mark for the preference that shows that scheme', () => {
    const rules = compileRules('.c', { [createSchemeKey('dark')]: { opacity: 1 } }, true, set)
    expect(rules.at(-1)).toContain(
      '@media (prefers-color-scheme: dark){@scope ([data-theme="system"])'
    )
    expect(rules.join('')).not.toContain('not (prefers-color-scheme: dark){@scope')
  })

  it('writes nothing under the mark for a selector that takes no scope guard', () => {
    const rules = compileRules('.c', { [createThemeNameKey('dark')]: {} }, true, set)
    expect(rules.join('')).not.toContain('@media')
  })
})
