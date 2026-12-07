import { themeScript, type ThemeScriptOptions } from './themeScript'

interface Page {
  stored?: string | null
  isDark?: boolean
  storage?: 'blocked' | 'missing'
  media?: 'throws' | 'missing'
}

/** Runs the text of the script against stand-ins for the page, and gives what it set on `<html>`. */
function run(text: string, page: Page = {}): [string, string] | undefined {
  let set: [string, string] | undefined
  const documentStandIn = {
    documentElement: {
      setAttribute(name: string, value: string) {
        set = [name, value]
      },
    },
  }
  const storage = {
    getItem(key: string) {
      if (page.storage === 'blocked') throw new Error('blocked')
      return key === 'umber-theme' || key === 'mine' ? (page.stored ?? null) : 'wrong key'
    },
  }
  const media = (query: string) => {
    if (page.media === 'throws') throw new Error('no media')
    return { matches: query === '(prefers-color-scheme: dark)' && page.isDark === true }
  }
  new Function('document', 'localStorage', 'matchMedia', text)(
    documentStandIn,
    page.storage === 'missing' ? undefined : storage,
    page.media === 'missing' ? undefined : media
  )
  return set
}

const fixed: ThemeScriptOptions = { names: ['light', 'dark', 'brand'], defaultTheme: 'light' }
const system: ThemeScriptOptions = { names: ['light', 'dark'], defaultTheme: 'system' }

describe('themeScript', () => {
  it('sets the stored name that is one of the names', () => {
    // region: stored
    const text = themeScript({ names: ['light', 'dark'], defaultTheme: 'light' })
    // endregion
    expect(run(text, { stored: 'dark' })).toEqual(['data-theme', 'dark'])
  })

  it('sets the default name when nothing is stored, or the stored name is not one of the names', () => {
    const text = themeScript(fixed)
    expect(run(text)).toEqual(['data-theme', 'light'])
    expect(run(text, { stored: 'sepia' })).toEqual(['data-theme', 'light'])
    expect(run(text, { stored: '__proto__' })).toEqual(['data-theme', 'light'])
    expect(run(themeScript({ ...fixed, defaultTheme: 'brand' }), { stored: 'nope' })).toEqual([
      'data-theme',
      'brand',
    ])
  })

  it('still sets the default when the storage throws or does not exist', () => {
    const text = themeScript(fixed)
    expect(run(text, { storage: 'blocked' })).toEqual(['data-theme', 'light'])
    expect(run(text, { storage: 'missing' })).toEqual(['data-theme', 'light'])
  })

  it('follows the system with defaultTheme system when nothing valid is stored', () => {
    const text = themeScript(system)
    expect(run(text, { isDark: true })).toEqual(['data-theme', 'dark'])
    expect(run(text, { isDark: false })).toEqual(['data-theme', 'light'])
    expect(run(text, { isDark: true, stored: 'sepia' })).toEqual(['data-theme', 'dark'])
  })

  it('prefers a stored name to the system', () => {
    expect(run(themeScript(system), { isDark: true, stored: 'light' })).toEqual([
      'data-theme',
      'light',
    ])
  })

  it('takes the light choice of the system when matchMedia throws or does not exist', () => {
    const text = themeScript(system)
    expect(run(text, { media: 'throws' })).toEqual(['data-theme', 'light'])
    expect(run(text, { media: 'missing' })).toEqual(['data-theme', 'light'])
  })

  it('maps the system to the names of `system`', () => {
    const text = themeScript({
      names: ['day', 'night'],
      defaultTheme: 'system',
      system: { light: 'day', dark: 'night' },
    })
    expect(run(text, { isDark: true })).toEqual(['data-theme', 'night'])
    expect(run(text)).toEqual(['data-theme', 'day'])
  })

  it('uses the attribute and the storage key it is given', () => {
    const text = themeScript({ ...fixed, attribute: 'data-color-mode', storageKey: 'mine' })
    expect(run(text, { stored: 'brand' })).toEqual(['data-color-mode', 'brand'])
    expect(run(text)).toEqual(['data-color-mode', 'light'])
  })

  it('is the same text for the same options, and holds no script tag', () => {
    const text = themeScript(fixed)
    expect(themeScript({ ...fixed })).toBe(text)
    expect(text).not.toMatch(/<\/?script/i)
    expect(themeScript({ ...fixed, attribute: 'data-x' })).not.toBe(text)
  })

  it('escapes what could close the script element, and the line separators', () => {
    const separators = String.fromCharCode(0x2028, 0x2029)
    const storageKey = `</script><script>alert(1)</script>${separators}"`
    const text = themeScript({ ...fixed, storageKey })
    expect(text).not.toContain('<')
    for (const separator of separators) expect(text).not.toContain(separator)
    expect(run(text, { stored: 'dark' })).toEqual(['data-theme', 'light'])
  })

  it('keeps a "$" of the storage key as it is', () => {
    const text = themeScript({ ...fixed, storageKey: "$'$&" })
    expect(run(text)).toEqual(['data-theme', 'light'])
  })

  it('rejects names that are not a non-empty list of names', () => {
    const rejects = (names: unknown) =>
      expect(() => themeScript({ names, defaultTheme: 'a' } as ThemeScriptOptions)).toThrow(
        'names must be a non-empty list'
      )
    rejects([])
    rejects('light')
    rejects(['light', ''])
    rejects(['light', 1])
    for (const name of ['</script>', 'a b', 'a"b', 'a]b']) rejects(['light', name])
  })

  it('rejects "system" as a name', () => {
    expect(() => themeScript({ names: ['system', 'dark'], defaultTheme: 'dark' })).toThrow(
      'keyword'
    )
  })

  it('rejects an attribute that is not data- and lowercase letters, digits and hyphens', () => {
    for (const attribute of ['class', 'data-', 'data-A', 'data-x"', 'onload', 'data-a b', '']) {
      expect(() => themeScript({ ...fixed, attribute })).toThrow('attribute must be')
    }
  })

  it('rejects an empty or non-string storage key', () => {
    expect(() => themeScript({ ...fixed, storageKey: '' })).toThrow('storageKey')
    expect(() => themeScript({ ...fixed, storageKey: 1 as unknown as string })).toThrow(
      'storageKey'
    )
  })

  it('rejects a default that is neither one of the names nor system', () => {
    expect(() => themeScript({ ...fixed, defaultTheme: 'sepia' })).toThrow('defaultTheme')
  })

  it('rejects system when the names it maps to are not in names', () => {
    expect(() => themeScript({ names: ['light', 'brand'], defaultTheme: 'system' })).toThrow(
      'system must name'
    )
    expect(() =>
      themeScript({
        names: ['light', 'dark'],
        defaultTheme: 'system',
        system: { light: 'light', dark: 'x' },
      })
    ).toThrow('system must name')
  })
})
