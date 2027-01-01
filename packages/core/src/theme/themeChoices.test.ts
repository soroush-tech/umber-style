import { setChoiceTakers, setPageChoiceSource } from './choiceListeners'
import {
  readChoiceEntries,
  readGivenChoice,
  readRecordedChoices,
  themeAttributes,
  toChoiceKey,
  type ThemeChoices,
} from './themeChoices'
import { themeScript, type ThemeScriptOptions } from './themeScript'
import { themeSwitchScript } from './themeSwitchScript'

const KEY = 'umber-theme'
const names = ['light', 'dark']
const named: ThemeScriptOptions = { names, defaultTheme: 'light' }
const followed: ThemeScriptOptions = { names, defaultTheme: 'light', system: true }
const system: ThemeScriptOptions = { names, defaultTheme: 'system' }

/** `options` rendered with `choices`, as after `readThemeChoices` of a server component. */
function withPage<T>(choices: ThemeChoices | undefined, render: () => T): T {
  setPageChoiceSource(() => choices)
  try {
    return render()
  } finally {
    setPageChoiceSource(undefined)
  }
}
const attributesFor = (options: ThemeScriptOptions, choices?: ThemeChoices) =>
  withPage(choices, () => themeAttributes(options))
const scriptFor = (options: ThemeScriptOptions, choices?: ThemeChoices) =>
  withPage(choices, () => themeScript(options))

afterEach(() => {
  setPageChoiceSource(undefined)
  setChoiceTakers()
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
    expect(attributesFor(named, { [KEY]: 'dark' })).toEqual({
      'data-theme': 'dark',
    })
    expect(attributesFor({ ...named, attribute: 'data-mode' }, { [KEY]: 'dark' })).toEqual({
      'data-mode': 'dark',
    })
  })

  it('gives the default with no choices, none, or an unknown one', () => {
    expect(themeAttributes(named)).toEqual({ 'data-theme': 'light' })
    expect(attributesFor(named, {})).toEqual({ 'data-theme': 'light' })
    expect(attributesFor(named, { [KEY]: 'sepia' })).toEqual({
      'data-theme': 'light',
    })
    expect(themeAttributes({ names: ['pink', 'blue'] })).toEqual({ 'data-theme': 'pink' })
  })

  it("gives 'system' under a named default that follows the device, and the default where it does not", () => {
    expect(attributesFor(followed, { [KEY]: 'system' })).toEqual({
      'data-theme': 'system',
    })
    expect(attributesFor(named, { [KEY]: 'system' })).toEqual({
      'data-theme': 'light',
    })
  })

  it('gives no attribute under a system default with no name chosen', () => {
    expect(themeAttributes(system)).toEqual({})
    expect(attributesFor(system, { [KEY]: 'system' })).toEqual({})
    expect(themeAttributes({ names, system: true })).toEqual({})
    expect(attributesFor(system, { [KEY]: 'dark' })).toEqual({
      'data-theme': 'dark',
    })
  })

  it('reads the choice of a custom storage key', () => {
    const options = { ...named, storageKey: 'app (theme)' }
    expect(attributesFor(options, { 'app%20%28theme%29': 'dark' })).toEqual({
      'data-theme': 'dark',
    })
    expect(attributesFor(options, { [KEY]: 'dark' })).toEqual({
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
    new Function(scriptFor(options, {}))()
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
    const text = scriptFor(named, {})
    expect(scriptFor(named, { [KEY]: 'dark', x: '</script>' })).toBe(text)
    expect(text).not.toContain('<')
    expect(text).not.toBe(themeScript(named))
    expect(scriptFor(named, undefined)).toBe(themeScript(named))
  })

  it('is the same with a plugin that gives choices, whatever it gives', () => {
    const text = scriptFor(named, {})
    const answers: (ThemeChoices | undefined)[] = [undefined, {}, { [KEY]: 'dark' }]
    for (const given of answers) {
      setChoiceTakers([{ name: 'reader', readThemeChoices: () => given }])
      expect(themeScript(named)).toBe(text)
    }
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

describe('the record of the choices on <html>', () => {
  const options = { names: ['light', 'dark'], defaultTheme: 'light' }
  const choices = { 'umber-theme': 'dark', 'umber-theme%3Apanel': 'light' }
  const gives = (given: ThemeChoices | undefined) =>
    setChoiceTakers([{ name: 'reader', readThemeChoices: () => given }])
  /** The element that a browser makes of the attributes. */
  const root = (attributes: Record<string, string>) => {
    const element = document.createElement('html')
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
    return element
  }

  it('is among the attributes where a plugin gives the choices, and is read back', () => {
    gives(choices)
    const attributes = themeAttributes(options)
    expect(attributes).toEqual({
      'data-theme': 'dark',
      'data-umber-choices': 'umber-theme=dark umber-theme%3Apanel=light',
    })
    expect(readRecordedChoices(root(attributes))).toEqual(choices)
  })

  it('is left out with choices of the page source alone, which no provider has', () => {
    expect(attributesFor(options, choices)).toEqual({ 'data-theme': 'dark' })
    gives(undefined)
    expect(attributesFor(options, choices)).toEqual({ 'data-theme': 'dark' })
  })

  it('is left out with none that has the form of a choice', () => {
    const answers: ThemeChoices[] = [{}, { 'a b': '"' }]
    for (const given of answers) {
      gives(given)
      expect(themeAttributes(options)).toEqual({ 'data-theme': 'light' })
    }
  })

  it('takes the choices of the page source before those of a plugin, an empty one too', () => {
    gives(choices)
    expect(attributesFor(options, {})).toEqual({
      'data-theme': 'light',
      'data-umber-choices': 'umber-theme=dark umber-theme%3Apanel=light',
    })
    expect(attributesFor(options, undefined)['data-theme']).toBe('dark')
  })

  it('gives nothing for an element without it, and takes the first of a key', () => {
    expect(readRecordedChoices(root({}))).toBeUndefined()
    expect(
      readChoiceEntries([
        ['a', 'x'],
        ['a', 'y'],
        ['__proto__', 'z'],
      ])
    ).toEqual(
      Object.fromEntries([
        ['a', 'x'],
        ['__proto__', 'z'],
      ])
    )
  })
})
