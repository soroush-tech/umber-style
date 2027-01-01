import { themeAttributes } from '@umber-style/core'
import { toChoiceKey, setPageChoiceSource } from '@umber-style/core/internal'
import { setChoiceSource } from './choiceSource'
import { readThemeChoices, themeCookie } from './cookie'

/** A `document` whose cookies are kept by name, with the text of each write. */
function stubDocument(cookie = '', protocol = 'http:') {
  const written: string[] = []
  const saved = new Map(
    cookie
      .split('; ')
      .filter(Boolean)
      .map((pair) => pair.split('=') as [string, string])
  )
  vi.stubGlobal('document', {
    get cookie() {
      return [...saved].map(([name, value]) => `${name}=${value}`).join('; ')
    },
    set cookie(text: string) {
      written.push(text)
      const [name, value] = text.split(';')[0].split('=')
      if (text.includes('Max-Age=0')) saved.delete(name)
      else saved.set(name, value)
    },
  })
  vi.stubGlobal('location', { protocol })
  return { written, read: () => document.cookie }
}

const take = (storageKey: string, name: string | undefined) =>
  themeCookie().takeThemeChoice?.(storageKey, name)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('themeCookie', () => {
  it('is a plugin with a stable name that writes no declaration', () => {
    const plugin = themeCookie()
    expect(plugin.name).toBe('theme-cookie')
    expect(plugin.declaration('color', 'red', '.c')).toBeUndefined()
  })

  it.each([
    ['http:', ''],
    ['https:', '; Secure'],
  ])('writes the choice on %s', (protocol, secure) => {
    const { written } = stubDocument('', protocol)
    take('umber-theme', 'dark')
    expect(written).toEqual([
      `umber.umber-theme=dark; Path=/; SameSite=Lax; Max-Age=31536000${secure}`,
    ])
  })

  it('writes only a choice that differs from the cookie', () => {
    const { written } = stubDocument('umber.umber-theme=dark')
    take('umber-theme', 'dark')
    expect(written).toEqual([])
    take('umber-theme', 'light')
    expect(written).toHaveLength(1)
  })

  it.each([
    ['http:', ''],
    ['https:', '; Secure'],
  ])('expires the cookie on %s where nothing is stored', (protocol, secure) => {
    const { written, read } = stubDocument('umber.umber-theme=dark; session=1', protocol)
    take('umber-theme', undefined)
    expect(written).toEqual([`umber.umber-theme=; Path=/; SameSite=Lax; Max-Age=0${secure}`])
    expect(read()).toBe('session=1')
    take('umber-theme', undefined)
    expect(written).toHaveLength(1)
  })

  it('does nothing with no document', () => {
    vi.stubGlobal('document', undefined)
    expect(() => take('umber-theme', 'dark')).not.toThrow()
  })

  it('leaves alone a document that refuses cookies', () => {
    vi.stubGlobal('document', {
      get cookie() {
        return ''
      },
      set cookie(_text: string) {
        throw new Error('sandboxed')
      },
    })
    vi.stubGlobal('location', { protocol: 'https:' })
    expect(() => take('umber-theme', 'dark')).not.toThrow()
  })

  it('keeps one cookie for each switch, which the reader and themeAttributes read back', () => {
    const { read } = stubDocument()
    const storageKey = "my theme;=(1)*'!é"
    take(storageKey, 'dark')
    take('umber-theme:panel', 'light')
    const choices = readThemeChoices(read())
    expect(choices).toEqual({
      [toChoiceKey(storageKey)]: 'dark',
      [toChoiceKey('umber-theme:panel')]: 'light',
    })
    expect(read().split('; ')).toHaveLength(2)
    setPageChoiceSource(() => choices)
    expect(themeAttributes({ names: ['light', 'dark'], storageKey })).toEqual({
      'data-theme': 'dark',
    })
    setPageChoiceSource(undefined)
  })
})

describe('readThemeChoices', () => {
  it.each([undefined, null, '', ';;', 'a', 'umber.', 'umber.=dark', 'umber.key', '=dark'])(
    'holds nothing for %j',
    (header) => {
      expect(readThemeChoices(header)).toEqual({})
    }
  )

  it('takes the cookies of the prefix only, with the spaces around them left out', () => {
    expect(
      readThemeChoices(' session=1; umber.a = dark ;other.umber.b=light; umber.c=x_-9')
    ).toEqual({ a: 'dark', c: 'x_-9' })
  })

  it('skips the keys and the values that do not fit the pattern', () => {
    const header = [
      'umber.bad%zz=dark',
      'umber.short%2=dark',
      'umber.lower%3a=dark',
      'umber.a b=dark',
      'umber.<=dark',
      'umber.empty=',
      'umber.quoted="dark"',
      'umber.spaced=da rk',
      'umber.eq=a=b',
      'umber.html=</script>',
      'umber.escaped=%3C',
      'umber.ok%3Akey=dark',
    ].join(';')
    expect(readThemeChoices(header)).toEqual({ 'ok%3Akey': 'dark' })
    expect(JSON.stringify(readThemeChoices(header))).not.toContain('<')
  })

  it('takes the first of a name that is there twice', () => {
    expect(readThemeChoices('umber.a=dark; umber.a=light')).toEqual({ a: 'dark' })
    expect(readThemeChoices('umber.a=</x>; umber.a=light')).toEqual({ a: 'light' })
  })

  it('holds a key named __proto__ as its own, and changes no prototype', () => {
    const choices = readThemeChoices('umber.__proto__=dark; umber.constructor=light')
    expect(Object.getPrototypeOf(choices)).toBe(Object.prototype)
    expect(Object.keys(choices)).toEqual(['__proto__', 'constructor'])
    expect(Object.getOwnPropertyDescriptor(choices, '__proto__')?.value).toBe('dark')
    expect(({} as Record<string, unknown>).dark).toBeUndefined()
  })

  it('reads a very long header', () => {
    const header = `${'x=1; '.repeat(100_000)}umber.a=dark; umber.b=${'l'.repeat(100_000)}`
    expect(readThemeChoices(header)).toEqual({ a: 'dark', b: 'l'.repeat(100_000) })
  })
})

describe('readThemeChoices of the plugin', () => {
  const read = () => themeCookie().readThemeChoices?.()

  afterEach(() => {
    vi.unstubAllGlobals()
    setChoiceSource(undefined)
    document.documentElement.removeAttribute('data-umber-choices')
  })

  it('gives what <html> was sent with, in a browser', () => {
    expect(read()).toBeUndefined()
    document.documentElement.setAttribute('data-umber-choices', 'umber-theme=dark')
    expect(read()).toEqual({ 'umber-theme': 'dark' })
  })

  it('has none on a server with no source', () => {
    vi.stubGlobal('document', undefined)
    expect(read()).toBeUndefined()
  })

  it('asks the source that was set first, and <html> where it has nothing', () => {
    document.documentElement.setAttribute('data-umber-choices', 'umber-theme=dark')
    setChoiceSource(() => ({ 'umber-theme': 'light' }))
    expect(read()).toEqual({ 'umber-theme': 'light' })
    setChoiceSource(() => ({}))
    expect(read()).toBeUndefined()
    setChoiceSource(() => undefined)
    expect(read()).toEqual({ 'umber-theme': 'dark' })
  })
})
