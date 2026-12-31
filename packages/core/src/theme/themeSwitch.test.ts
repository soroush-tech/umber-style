import { setChoiceTakers } from './choiceListeners'
import { createThemeSwitchStore, PAGE_SWITCH_KEY, readSwitchKey, themeSwitch } from './themeSwitch'

const registration = { names: ['light', 'dark'], storageKey: 'umber-theme:panel' }

/** A `localStorage` that remembers, or throws, for the test. */
function stubStorage(isBlocked = false) {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    setItem(key: string, value: string) {
      if (isBlocked) throw new Error('blocked')
      saved.set(key, value)
    },
    getItem(key: string) {
      if (isBlocked) throw new Error('blocked')
      return saved.get(key) ?? null
    },
    removeItem(key: string) {
      if (isBlocked) throw new Error('blocked')
      saved.delete(key)
    },
  })
  return saved
}

describe('the theme switch store', () => {
  let warn: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development')
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('has nothing chosen at first, and is one store for every copy', () => {
    expect(createThemeSwitchStore().read('panel')).toBeUndefined()
    expect(themeSwitch.read('never-chosen')).toBeUndefined()
    expect(PAGE_SWITCH_KEY).toBe('')
  })

  it('shows the default name of the registration while nothing is chosen, and never stores it', () => {
    const saved = stubStorage()
    const store = createThemeSwitchStore()
    const off = store.register('panel', { ...registration, defaultName: 'dark' })
    expect(store.read('panel')).toBe('dark')
    // A provider shows its own default: the one here may be another provider's.
    expect(store.readChosen('panel')).toBeUndefined()
    expect(saved.size).toBe(0)
    store.set('panel', 'light')
    expect(store.read('panel')).toBe('light')
    off()
    store.clear()
    expect(store.read('panel')).toBeUndefined()
  })

  it('takes no attribute that holds a default of the switch, the one now or an earlier one', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    const holds = (name: string) => ({ getAttribute: () => name })
    const off = store.register('panel', { ...registration, defaultName: 'dark' })
    store.adopt('panel', holds('dark'), 'data-theme')
    off()
    store.register('panel', { ...registration, defaultName: 'light' })
    store.adopt('panel', holds('dark'), 'data-theme')
    expect(store.read('panel')).toBe('light')
    store.clear()
    store.register('panel', { ...registration, defaultName: 'light' })
    store.adopt('panel', holds('dark'), 'data-theme')
    expect(store.readChosen('panel')).toBe('dark')
  })

  it('chooses a name: remembers it, stores it and tells the listeners of that key only', () => {
    const saved = stubStorage()
    const store = createThemeSwitchStore()
    const own = vi.fn()
    const other = vi.fn()
    store.register('panel', registration)
    store.subscribe('panel', own)
    store.subscribe('other', other)
    store.set('panel', 'dark')
    expect(store.read('panel')).toBe('dark')
    expect(saved.get('umber-theme:panel')).toBe('dark')
    expect(own).toHaveBeenCalledTimes(1)
    expect(other).not.toHaveBeenCalled()
  })

  it('stops telling a listener that unsubscribed', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    const listener = vi.fn()
    store.register('panel', registration)
    store.subscribe('panel', listener)()
    store.set('panel', 'dark')
    expect(listener).not.toHaveBeenCalled()
  })

  it('keeps the choice in memory when the storage is blocked or missing', () => {
    const store = createThemeSwitchStore()
    store.register('panel', registration)
    stubStorage(true)
    store.set('panel', 'dark')
    expect(store.read('panel')).toBe('dark')
    vi.stubGlobal('localStorage', undefined)
    store.set('panel', 'light')
    expect(store.read('panel')).toBe('light')
  })

  it('warns in development, and ignores a name that is not one of the names', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', registration)
    store.set('panel', 'sepia')
    expect(store.read('panel')).toBeUndefined()
    expect(warn.mock.calls[0][0]).toContain('"sepia" is not one of the names of the switch "panel"')
    store.register(PAGE_SWITCH_KEY, registration)
    store.set(PAGE_SWITCH_KEY, 'sepia')
    expect(warn.mock.calls[1][0]).toContain('of the page')
  })

  it('warns in development, and ignores a key that no provider holds', () => {
    const store = createThemeSwitchStore()
    store.set('panel', 'dark')
    store.set(PAGE_SWITCH_KEY, 'dark')
    expect(store.read('panel')).toBeUndefined()
    expect(warn.mock.calls[0][0]).toContain('no ThemeProvider holds the switch "panel"')
    expect(warn.mock.calls[1][0]).toContain('of the page')
  })

  it('says nothing outside development', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const store = createThemeSwitchStore()
    store.set('panel', 'dark')
    store.register('panel', registration)
    store.set('panel', 'sepia')
    expect(warn).not.toHaveBeenCalled()
  })

  it('warns once for each key that two providers hold, and the last one wins', () => {
    const store = createThemeSwitchStore()
    store.register('panel', registration)
    store.register('panel', registration)
    store.register('panel', registration)
    store.register(PAGE_SWITCH_KEY, registration)
    store.register(PAGE_SWITCH_KEY, registration)
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[0][0]).toContain('"panel"')
    expect(warn.mock.calls[1][0]).toContain('of the page')
  })

  it('takes a registration back, unless a later provider holds the key now', () => {
    const store = createThemeSwitchStore()
    const first = store.register('panel', registration)
    const second = store.register('panel', { ...registration, names: ['light', 'dark', 'x'] })
    first()
    stubStorage()
    store.set('panel', 'x')
    expect(store.read('panel')).toBe('x')
    second()
    store.set('panel', 'light')
    expect(store.read('panel')).toBe('x')
  })

  it('forgets everything on clear', () => {
    const store = createThemeSwitchStore()
    const listener = vi.fn()
    stubStorage()
    store.register('panel', registration)
    store.subscribe('panel', listener)
    store.set('panel', 'dark')
    store.clear()
    expect(store.read('panel')).toBeUndefined()
    store.set('panel', 'light')
    expect(warn).toHaveBeenCalled()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  describe('a controlled provider', () => {
    it('shows its name whatever is chosen, and tells the listeners only when the shown name changes', () => {
      stubStorage()
      const store = createThemeSwitchStore()
      const listener = vi.fn()
      store.subscribe('panel', listener)
      const off = store.register('panel', { ...registration, controlled: 'dark' })
      expect(store.read('panel')).toBe('dark')
      expect(listener).toHaveBeenCalledTimes(1)
      store.set('panel', 'light')
      expect(store.read('panel')).toBe('dark')
      off()
      expect(store.read('panel')).toBe('light')
      expect(listener).toHaveBeenCalledTimes(3)
    })

    it('does not tell anyone when the name it shows is the one already read', () => {
      stubStorage()
      const store = createThemeSwitchStore()
      store.register('panel', registration)
      store.set('panel', 'dark')
      const listener = vi.fn()
      store.subscribe('panel', listener)
      const off = store.register('panel', { ...registration, controlled: 'dark' })
      expect(listener).not.toHaveBeenCalled()
      // Taking the last registration back changes the names (none), not the name.
      off()
      expect(listener).toHaveBeenCalledTimes(1)
      expect(store.read('panel')).toBe('dark')
    })

    it('does not tell anyone when an earlier registration is taken back after a later one', () => {
      const store = createThemeSwitchStore()
      const first = store.register('panel', { ...registration, controlled: 'dark' })
      store.register('panel', { ...registration, controlled: 'light' })
      const listener = vi.fn()
      store.subscribe('panel', listener)
      first()
      expect(store.read('panel')).toBe('light')
      expect(listener).not.toHaveBeenCalled()
    })
  })

  describe('adopt', () => {
    const element = (value: string | null) => ({ getAttribute: () => value })

    it('takes the name that the attribute holds and tells the listeners, once', () => {
      const store = createThemeSwitchStore()
      const listener = vi.fn()
      store.register('panel', registration)
      store.subscribe('panel', listener)
      store.adopt('panel', element('dark'), 'data-theme')
      store.adopt('panel', element('dark'), 'data-theme')
      expect(store.read('panel')).toBe('dark')
      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('does not store what it took', () => {
      const saved = stubStorage()
      const store = createThemeSwitchStore()
      store.register('panel', registration)
      store.adopt('panel', element('dark'), 'data-theme')
      expect(saved.size).toBe(0)
    })

    it('restores a stored name where no script ran: no attribute, or the default one', () => {
      const saved = stubStorage()
      saved.set('umber-theme:panel', 'dark')
      const store = createThemeSwitchStore()
      store.register('panel', registration)
      store.adopt('panel', element(null), 'data-theme')
      expect(store.read('panel')).toBe('dark')
      const other = createThemeSwitchStore()
      other.register('panel', registration)
      other.adopt('panel', element('light'), 'data-theme')
      expect(other.read('panel')).toBe('dark')
    })

    it('does nothing when the script applied the stored name already', () => {
      const saved = stubStorage()
      saved.set('umber-theme:panel', 'dark')
      const store = createThemeSwitchStore()
      const listener = vi.fn()
      store.register('panel', registration)
      store.adopt('panel', element('dark'), 'data-theme')
      store.subscribe('panel', listener)
      store.adopt('panel', element('dark'), 'data-theme')
      expect(listener).not.toHaveBeenCalled()
    })

    it('ignores a stored name that is unknown, and a storage that throws', () => {
      const saved = stubStorage()
      saved.set('umber-theme:panel', 'sepia')
      const store = createThemeSwitchStore()
      store.register('panel', registration)
      store.adopt('panel', element(null), 'data-theme')
      expect(store.read('panel')).toBeUndefined()
      stubStorage(true)
      store.adopt('panel', element('dark'), 'data-theme')
      expect(store.read('panel')).toBe('dark')
    })

    it('leaves alone an element with no attribute, no element, an unknown name or no registration', () => {
      const store = createThemeSwitchStore()
      store.register('panel', registration)
      store.adopt('panel', element(null), 'data-theme')
      store.adopt('panel', null, 'data-theme')
      store.adopt('panel', element('sepia'), 'data-theme')
      store.adopt('other', element('dark'), 'data-theme')
      expect(store.read('panel')).toBeUndefined()
      expect(store.read('other')).toBeUndefined()
    })
  })
})

describe('a switch that follows the device', () => {
  const system = { ...registration, isSystem: true }
  const element = (value: string | null) => ({ getAttribute: () => value })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('reads system while nothing is chosen, and lists it after its names', () => {
    const store = createThemeSwitchStore()
    expect(store.readNames('panel')).toEqual([])
    store.register('panel', system)
    expect(store.read('panel')).toBe('system')
    expect(store.readNames('panel')).toEqual(['light', 'dark', 'system'])
    expect(store.readNames('panel')).toBe(store.readNames('panel'))
  })

  it('lists only its names when it cannot follow the device', () => {
    const store = createThemeSwitchStore()
    const listener = vi.fn()
    store.subscribe('panel', listener)
    store.register('panel', registration)
    // Nothing is chosen, but the names appeared: the readers are told.
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.readNames('panel')).toEqual(['light', 'dark'])
  })

  it('forgets the stored name on system, and tells the listeners', () => {
    const saved = stubStorage()
    const store = createThemeSwitchStore()
    const listener = vi.fn()
    store.register('panel', system)
    store.set('panel', 'dark')
    store.subscribe('panel', listener)
    store.set('panel', 'system')
    expect(store.read('panel')).toBe('system')
    expect(saved.size).toBe(0)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('goes back to system also with a storage that throws or does not exist', () => {
    stubStorage(true)
    const store = createThemeSwitchStore()
    store.register('panel', system)
    store.set('panel', 'dark')
    store.set('panel', 'system')
    expect(store.read('panel')).toBe('system')
    store.set('panel', 'dark')
    vi.stubGlobal('localStorage', undefined)
    store.set('panel', 'system')
    expect(store.read('panel')).toBe('system')
  })

  it('reads a remembered system as nothing under a switch that cannot follow', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    const off = store.register('panel', system)
    store.set('panel', 'system')
    off()
    expect(store.read('panel')).toBeUndefined()
    store.register('panel', registration)
    expect(store.read('panel')).toBeUndefined()
  })

  it('warns in development, and ignores system in a switch that cannot follow', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const saved = stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', registration)
    store.set('panel', 'dark')
    store.set('panel', 'system')
    expect(store.read('panel')).toBe('dark')
    expect(saved.get('umber-theme:panel')).toBe('dark')
    expect(warn.mock.calls[0][0]).toContain('"system" is not one of the names')
    vi.stubEnv('NODE_ENV', 'production')
    store.set('panel', 'system')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('takes a stored name, and never the attribute', () => {
    const saved = stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', system)
    store.adopt('panel', element('dark'), 'data-theme')
    expect(store.read('panel')).toBe('system')
    saved.set('umber-theme:panel', 'dark')
    store.adopt('panel', element('light'), 'data-theme')
    expect(store.read('panel')).toBe('dark')
  })

  it('shows the controlled name of its provider', () => {
    const store = createThemeSwitchStore()
    store.register('panel', { ...system, controlled: 'dark' })
    expect(store.read('panel')).toBe('dark')
  })
})

describe('a switch with a named default that can follow the device', () => {
  const named = { ...registration, canFollow: true }
  const element = (value: string | null) => ({ getAttribute: () => value })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('offers system, reads nothing until one is chosen, and stores it', () => {
    const saved = stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', named)
    expect(store.read('panel')).toBeUndefined()
    expect(store.readNames('panel')).toEqual(['light', 'dark', 'system'])
    store.set('panel', 'system')
    expect(store.read('panel')).toBe('system')
    expect(saved.get('umber-theme:panel')).toBe('system')
  })

  it('takes a stored system, whatever the element holds', () => {
    stubStorage().set('umber-theme:panel', 'system')
    const store = createThemeSwitchStore()
    const listener = vi.fn()
    store.register('panel', named)
    store.subscribe('panel', listener)
    store.adopt('panel', element('dark'), 'data-theme')
    store.adopt('panel', element('dark'), 'data-theme')
    expect(store.read('panel')).toBe('system')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('takes system from the element, and not under a switch that cannot follow', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.adopt('panel', element('system'), 'data-theme')
    expect(store.read('panel')).toBe('system')
    const other = createThemeSwitchStore()
    other.register('panel', registration)
    other.adopt('panel', element('system'), 'data-theme')
    expect(other.read('panel')).toBeUndefined()
  })

  it('takes the attribute when nothing is stored or chosen, as any named default', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.adopt('panel', element('dark'), 'data-theme')
    expect(store.read('panel')).toBe('dark')
  })
})

describe('readSwitchKey', () => {
  it('is the page key for the page, the own key for a nested provider, and none without a switch', () => {
    expect(readSwitchKey(true, true, undefined)).toBe(PAGE_SWITCH_KEY)
    expect(readSwitchKey(true, false, 'panel')).toBe('panel')
    expect(readSwitchKey(false, true, 'panel')).toBeUndefined()
  })
})

describe('the choice told to plugins', () => {
  const take = vi.fn()
  const holds = (name: string | null) => ({ getAttribute: () => name })
  const named = { ...registration, defaultName: 'light' }
  const system = { ...registration, isSystem: true, defaultName: 'system' }

  beforeEach(() => {
    setChoiceTakers([{ name: 'taker', takeThemeChoice: take }])
  })

  afterEach(() => {
    setChoiceTakers()
    take.mockReset()
    vi.unstubAllGlobals()
  })

  it('tells the name that set stored', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.set('panel', 'dark')
    expect(take.mock.calls).toEqual([['umber-theme:panel', 'dark']])
  })

  it('tells the name of a storage that is blocked', () => {
    stubStorage(true)
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.set('panel', 'dark')
    expect(take.mock.calls).toEqual([['umber-theme:panel', 'dark']])
  })

  it("tells 'system' under a named default, and no name under a system default", () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', { ...named, canFollow: true })
    store.set('panel', 'system')
    store.register('page', { ...system, storageKey: 'umber-theme' })
    store.set('page', 'system')
    expect(take.mock.calls).toEqual([
      ['umber-theme:panel', 'system'],
      ['umber-theme', undefined],
    ])
  })

  it('tells nothing for a name or a key that set ignores', () => {
    stubStorage()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.set('panel', 'blue')
    store.set('other', 'dark')
    expect(take).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('tells the stored choice at adopt, also when it is taken already', () => {
    stubStorage().set('umber-theme:panel', 'dark')
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.adopt('panel', null, 'data-theme')
    store.adopt('panel', null, 'data-theme')
    expect(take.mock.calls).toEqual([
      ['umber-theme:panel', 'dark'],
      ['umber-theme:panel', 'dark'],
    ])
  })

  it('tells at adopt that there is none, with nothing stored or an attribute that is no choice', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.adopt('panel', holds(null), 'data-theme')
    store.adopt('panel', holds('light'), 'data-theme')
    store.adopt('panel', holds('blue'), 'data-theme')
    expect(take.mock.calls).toEqual(Array(3).fill(['umber-theme:panel', undefined]))
    expect(store.readChosen('panel')).toBeUndefined()
  })

  it('tells the choice that adopt takes from the attribute', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', named)
    store.adopt('panel', holds('dark'), 'data-theme')
    expect(take.mock.calls).toEqual([['umber-theme:panel', 'dark']])
  })

  it("tells at adopt the stored 'system' of a named default, and none under a system default", () => {
    const saved = stubStorage()
    saved.set('umber-theme:panel', 'system')
    saved.set('umber-theme', 'system')
    const store = createThemeSwitchStore()
    store.register('panel', { ...named, canFollow: true })
    store.adopt('panel', null, 'data-theme')
    store.register('page', { ...system, storageKey: 'umber-theme' })
    store.adopt('page', holds('dark'), 'data-theme')
    expect(take.mock.calls).toEqual([
      ['umber-theme:panel', 'system'],
      ['umber-theme', undefined],
    ])
  })

  it('tells nothing of a controlled switch, at set or at adopt', () => {
    stubStorage()
    const store = createThemeSwitchStore()
    store.register('panel', { ...named, controlled: 'dark' })
    store.adopt('panel', null, 'data-theme')
    store.set('panel', 'light')
    expect(take).not.toHaveBeenCalled()
  })

  it('switches all the same when a plugin throws', () => {
    stubStorage()
    take.mockImplementation(() => {
      throw new Error('broken')
    })
    const store = createThemeSwitchStore()
    store.register('panel', named)
    const listener = vi.fn()
    store.subscribe('panel', listener)
    expect(() => store.set('panel', 'dark')).not.toThrow()
    expect(listener).toHaveBeenCalled()
    expect(store.read('panel')).toBe('dark')
  })
})
