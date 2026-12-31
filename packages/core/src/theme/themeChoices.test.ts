import { readGivenChoice, themeAttributes, toChoiceKey } from './themeChoices'
import { themeScript, type ThemeScriptOptions } from './themeScript'
import { themeSwitchScript } from './themeSwitchScript'

const KEY = 'umber-theme'
const names = ['light', 'dark']
const named: ThemeScriptOptions = { names, defaultTheme: 'light' }
const followed: ThemeScriptOptions = { names, defaultTheme: 'light', system: true }
const system: ThemeScriptOptions = { names, defaultTheme: 'system' }

afterEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  vi.restoreAllMocks()
})

describe('toChoiceKey', () => {
  it('encodes a storage key, and the characters that a cookie name refuses and encodeURIComponent keeps', () => {
    expect(toChoiceKey('umber-theme')).toBe('umber-theme')
    expect(toChoiceKey('umber-theme:panel')).toBe('umber-theme%3Apanel')
    expect(toChoiceKey("a!b'c(d)e*f")).toBe('a%21b%27c%28d%29e%2Af')
    expect(toChoiceKey('x y;=')).toBe('x%20y%3B%3D')
  })
})

describe('readGivenChoice', () => {
  const set = { names, storageKey: KEY, system: undefined }
  const following = { ...set, system: { light: 'light', dark: 'dark' } }

  it('gives a name of the set, stored under the encoded storage key', () => {
    expect(readGivenChoice(set, { [KEY]: 'dark' })).toBe('dark')
    expect(
      readGivenChoice(
        { ...set, storageKey: 'umber-theme:panel' },
        { 'umber-theme%3Apanel': 'dark' }
      )
    ).toBe('dark')
    expect(
      readGivenChoice({ ...set, storageKey: 'umber-theme:panel' }, { 'umber-theme:panel': 'dark' })
    ).toBeUndefined()
  })

  it('gives nothing without choices, for another key, or for an unknown name', () => {
    expect(readGivenChoice(set, undefined)).toBeUndefined()
    expect(readGivenChoice(set, {})).toBeUndefined()
    expect(readGivenChoice(set, { other: 'dark' })).toBeUndefined()
    expect(readGivenChoice(set, { [KEY]: 'sepia' })).toBeUndefined()
    expect(readGivenChoice(set, { [KEY]: '' })).toBeUndefined()
  })

  it("gives 'system' only to a set that follows the device", () => {
    expect(readGivenChoice(set, { [KEY]: 'system' })).toBeUndefined()
    expect(readGivenChoice(following, { [KEY]: 'system' })).toBe('system')
  })

  it('takes nothing from the prototype of the choices', () => {
    for (const storageKey of ['__proto__', 'constructor', 'toString']) {
      expect(readGivenChoice({ ...following, storageKey }, {})).toBeUndefined()
    }
    expect(readGivenChoice(set, { [KEY]: 'constructor' })).toBeUndefined()
    expect(readGivenChoice(set, { [KEY]: '__proto__' })).toBeUndefined()
  })
})

describe('themeAttributes', () => {
  it('gives the chosen name, under the attribute', () => {
    expect(themeAttributes({ ...named, choices: { [KEY]: 'dark' } })).toEqual({
      'data-theme': 'dark',
    })
    expect(
      themeAttributes({ ...named, attribute: 'data-mode', choices: { [KEY]: 'dark' } })
    ).toEqual({ 'data-mode': 'dark' })
  })

  it('gives the default with no choices, none, or an unknown one', () => {
    expect(themeAttributes(named)).toEqual({ 'data-theme': 'light' })
    expect(themeAttributes({ ...named, choices: {} })).toEqual({ 'data-theme': 'light' })
    expect(themeAttributes({ ...named, choices: { [KEY]: 'sepia' } })).toEqual({
      'data-theme': 'light',
    })
    expect(themeAttributes({ names: ['pink', 'blue'] })).toEqual({ 'data-theme': 'pink' })
  })

  it("gives 'system' under a named default that follows the device, and the default where it does not", () => {
    expect(themeAttributes({ ...followed, choices: { [KEY]: 'system' } })).toEqual({
      'data-theme': 'system',
    })
    expect(themeAttributes({ ...named, choices: { [KEY]: 'system' } })).toEqual({
      'data-theme': 'light',
    })
  })

  it('gives no attribute under a system default with no name chosen', () => {
    expect(themeAttributes(system)).toEqual({})
    expect(themeAttributes({ ...system, choices: { [KEY]: 'system' } })).toEqual({})
    expect(themeAttributes({ names, system: true })).toEqual({})
    expect(themeAttributes({ ...system, choices: { [KEY]: 'dark' } })).toEqual({
      'data-theme': 'dark',
    })
  })

  it('reads the choice of a custom storage key', () => {
    const options = { ...named, storageKey: 'app (theme)' }
    expect(themeAttributes({ ...options, choices: { 'app%20%28theme%29': 'dark' } })).toEqual({
      'data-theme': 'dark',
    })
    expect(themeAttributes({ ...options, choices: { [KEY]: 'dark' } })).toEqual({
      'data-theme': 'light',
    })
  })

  it('throws a TypeError for options that themeScript refuses, with its own label', () => {
    expect(() => themeAttributes({ names: [] })).toThrow(/^themeAttributes: names/)
    expect(() => themeAttributes({ names, defaultTheme: 'sepia' })).toThrow(
      /^themeAttributes: defaultTheme/
    )
    expect(() => themeAttributes({ names: ['pink'], system: true })).toThrow(
      /^themeAttributes: system/
    )
  })
})

describe('the script with choices, in a page', () => {
  /** Runs the text of the page script and reads the attribute of `<html>`; `before` is what a server wrote. */
  function run(options: ThemeScriptOptions, stored: string | null, before?: string) {
    const root = document.documentElement
    if (before === undefined) root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', before)
    localStorage.clear()
    if (stored !== null) localStorage.setItem(KEY, stored)
    new Function(themeScript({ ...options, choices: {} }))()
    return root.getAttribute('data-theme')
  }

  it('keeps the attribute of the server where the stored choice is the same', () => {
    expect(run(named, 'dark', 'dark')).toBe('dark')
  })

  it('writes a stored choice that differs from the one of the server', () => {
    expect(run(named, 'light', 'dark')).toBe('light')
    expect(run(system, 'dark', 'light')).toBe('dark')
    expect(run(followed, 'system', 'dark')).toBe('system')
  })

  it('writes the default, or takes a stale attribute off, when nothing valid is stored', () => {
    expect(run(named, null, 'dark')).toBe('light')
    expect(run(named, 'sepia', 'dark')).toBe('light')
    expect(run(named, 'system', 'dark')).toBe('light')
    expect(run(system, null, 'dark')).toBeNull()
    expect(run(system, 'system', 'dark')).toBeNull()
    expect(run(system, null)).toBeNull()
  })

  it('corrects the attribute when the storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(run(named, null, 'dark')).toBe('light')
    expect(run(system, null, 'dark')).toBeNull()
  })

  it('has a text that does not depend on what the choices hold, and holds no <', () => {
    const text = themeScript({ ...named, choices: {} })
    expect(themeScript({ ...named, choices: { [KEY]: 'dark', x: '</script>' } })).toBe(text)
    expect(text).not.toContain('<')
    expect(themeScript({ ...named, choices: undefined })).toBe(themeScript(named))
  })

  /** Runs the text of the script of a panel inside an element that a server gave `before`. */
  function runPanel(defaultTheme: string, stored: string | null, before?: string) {
    const element = document.createElement('div')
    if (before !== undefined) element.setAttribute('data-theme', before)
    const script = element.appendChild(document.createElement('script'))
    vi.spyOn(document, 'currentScript', 'get').mockReturnValue(script)
    localStorage.clear()
    if (stored !== null) localStorage.setItem('umber-theme:panel', stored)
    new Function(
      themeSwitchScript({ names, defaultTheme, storageKey: 'umber-theme:panel', choices: {} })
    )()
    return element.getAttribute('data-theme')
  }

  it('does the same on the element of a panel', () => {
    expect(runPanel('light', 'dark', 'dark')).toBe('dark')
    expect(runPanel('light', 'light', 'dark')).toBe('light')
    expect(runPanel('light', null, 'dark')).toBe('light')
    expect(runPanel('system', null, 'dark')).toBeNull()
    expect(runPanel('system', 'dark')).toBe('dark')
  })
})

describe('the script without choices', () => {
  it('is byte for byte what it was', () => {
    expect(themeScript(named)).toBe(
      '(function(c){var s=null;try{s=localStorage.getItem(c.key)}catch(e){}if(c.names.indexOf(s)===-1)s=c.base;if(s)document.documentElement.setAttribute(c.attribute,s)}({"names":["light","dark"],"base":"light","key":"umber-theme","attribute":"data-theme"}))'
    )
    expect(themeSwitchScript({ names, defaultTheme: 'light' })).toBe(
      '(function(c){var s=null;try{s=localStorage.getItem(c.key)}catch(e){}if(c.names.indexOf(s)===-1)s=c.base;if(s)document.currentScript.parentElement.setAttribute(c.attribute,s)}({"names":["light","dark"],"key":"umber-theme","attribute":"data-theme"}))'
    )
  })
})
