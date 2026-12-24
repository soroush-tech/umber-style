import { themeScript, type ThemeScriptOptions } from './themeScript'

interface Page {
  stored?: string | null
  isDark?: boolean
  storage?: 'blocked' | 'missing'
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
  const media = () => ({ matches: page.isDark === true })
  new Function('document', 'localStorage', 'matchMedia', text)(
    documentStandIn,
    page.storage === 'missing' ? undefined : storage,
    media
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

  it('sets the default when nothing is stored, or the stored name is not one of the names', () => {
    const text = themeScript(fixed)
    expect(run(text)).toEqual(['data-theme', 'light'])
    expect(run(text, { stored: 'sepia' })).toEqual(['data-theme', 'light'])
    expect(run(text, { stored: '__proto__', isDark: true })).toEqual(['data-theme', 'light'])
    // With no default given and no `system`, the first name is it.
    expect(run(themeScript({ names: ['pink', 'blue'] }))).toEqual(['data-theme', 'pink'])
  })

  it('sets nothing for a system default, given or implied by `system`: the CSS follows the system', () => {
    for (const options of [system, { names: fixed.names, system: true }]) {
      const text = themeScript(options)
      expect(run(text, { isDark: true })).toBeUndefined()
      expect(run(text, { stored: 'sepia' })).toBeUndefined()
    }
  })

  it('sets the default when the storage throws or does not exist', () => {
    const text = themeScript(fixed)
    expect(run(text, { storage: 'blocked' })).toEqual(['data-theme', 'light'])
    expect(run(text, { storage: 'missing' })).toEqual(['data-theme', 'light'])
  })

  it('sets a stored name whatever the system says', () => {
    expect(run(themeScript(system), { isDark: true, stored: 'light' })).toEqual([
      'data-theme',
      'light',
    ])
  })

  it('takes the names of `system` that differ', () => {
    const names = ['day', 'night']
    const picked = { light: 'day', dark: 'night' }
    const text = themeScript({ names, system: picked })
    expect(run(text, { stored: 'night' })).toEqual(['data-theme', 'night'])
    expect(run(text)).toBeUndefined()
    expect(themeScript({ names, defaultTheme: 'system', system: picked })).toBe(text)
  })

  it('writes a stored system under a named default that follows the device, for the CSS to follow', () => {
    const text = themeScript({ ...fixed, system: true })
    expect(run(text, { stored: 'system', isDark: true })).toEqual(['data-theme', 'system'])
    expect(run(text)).toEqual(['data-theme', 'light'])
  })

  it('takes a stored system for nothing stored under a system default, or where the device is not followed', () => {
    expect(run(themeScript(system), { stored: 'system' })).toBeUndefined()
    expect(run(themeScript(fixed), { stored: 'system' })).toEqual(['data-theme', 'light'])
    expect(run(themeScript({ ...fixed, system: false }), { stored: 'system' })).toEqual([
      'data-theme',
      'light',
    ])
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
    // The storage of the stand-in answers for another key, which is no name: the default.
    expect(run(text, { stored: 'dark' })).toEqual(['data-theme', 'light'])
  })

  it('keeps a "$" of the storage key as it is', () => {
    const storageKey = "$'$&"
    const text = themeScript({ ...fixed, storageKey })
    expect(text).toContain(JSON.stringify(storageKey))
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

  it('rejects `system` when the names it maps to are not in names, whatever the default', () => {
    expect(() => themeScript({ names: ['a', 'b'], defaultTheme: 'a', system: true })).toThrow(
      'system must name'
    )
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
