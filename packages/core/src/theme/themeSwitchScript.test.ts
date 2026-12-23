import { themeSwitchScript } from './themeSwitchScript'

/** Runs the text against stand-ins for the page; gives what it set on the parent of the script. */
function run(text: string, stored: string | null | 'throws', hasStorage = true) {
  const set: [string, string][] = []
  const script = {
    parentElement: { setAttribute: (name: string, value: string) => set.push([name, value]) },
  }
  const storage = {
    getItem(key: string) {
      if (stored === 'throws') throw new Error('blocked')
      return key === 'umber-theme:panel' ? stored : 'wrong key'
    },
  }
  new Function('document', 'localStorage', text)(
    { currentScript: script },
    hasStorage ? storage : undefined
  )
  return set
}

describe('themeSwitchScript', () => {
  const text = themeSwitchScript({ names: ['light', 'dark'], storageKey: 'umber-theme:panel' })

  it('sets the attribute of the parent of the script to the stored name', () => {
    expect(run(text, 'dark')).toEqual([['data-theme', 'dark']])
  })

  it('writes a stored system, which the CSS follows, unless the default is system', () => {
    const named = themeSwitchScript({
      names: ['light', 'dark'],
      defaultTheme: 'dark',
      system: true,
      storageKey: 'umber-theme:panel',
    })
    expect(run(named, 'system')).toEqual([['data-theme', 'system']])
    expect(run(text, 'system')).toEqual([])
    const system = themeSwitchScript({
      names: ['light', 'dark'],
      defaultTheme: 'system',
      storageKey: 'umber-theme:panel',
    })
    expect(run(system, 'system')).toEqual([])
  })

  it('sets nothing when nothing, or something unknown, is stored', () => {
    expect(run(text, null)).toEqual([])
    expect(run(text, 'sepia')).toEqual([])
    expect(run(text, '__proto__')).toEqual([])
  })

  it('never throws in the page: a blocked or missing storage leaves the attribute alone', () => {
    expect(run(text, 'throws')).toEqual([])
    expect(run(text, 'dark', false)).toEqual([])
  })

  it('uses the attribute and the default storage key it is given', () => {
    const other = themeSwitchScript({ names: ['a'], attribute: 'data-mode' })
    expect(other).toContain('"key":"umber-theme"')
    expect(other).toContain('"attribute":"data-mode"')
  })

  it('has no script tag, and depends only on its options', () => {
    expect(text).not.toContain('<script')
    expect(themeSwitchScript({ names: ['light', 'dark'], storageKey: 'umber-theme:panel' })).toBe(
      text
    )
  })

  it('escapes what could close the script, and does not read $ as a pattern', () => {
    const risky = themeSwitchScript({ names: ['a'], storageKey: '</script>$&' })
    expect(risky).not.toContain('</script>')
    expect(risky).toContain('\\u003c/script>$&')
  })

  it('throws a TypeError for options it cannot embed', () => {
    expect(() => themeSwitchScript({ names: [] })).toThrow(/themeSwitchScript: names must be/)
    expect(() => themeSwitchScript({ names: ['a b'] })).toThrow(TypeError)
    expect(() => themeSwitchScript({ names: ['a'], attribute: 'class' })).toThrow(/attribute/)
    expect(() => themeSwitchScript({ names: ['a'], storageKey: '' })).toThrow(/storageKey/)
  })
})
