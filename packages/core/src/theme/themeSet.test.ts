import {
  readDefaultName,
  readImplicitDefault,
  readKnownName,
  readShownName,
  readSwitchAttribute,
  completeThemeSet,
  readThemeSet,
  readThemeSetDraft,
  type ThemeSetProps,
} from './themeSet'

const themes = { light: {}, dark: {}, contrast: {} }
const outermost = { isOutermost: true }
const nested = { isOutermost: false }

/** The settings of a valid set, with `props` changed. */
function read(props: ThemeSetProps = {}, isOutermost = true) {
  return readThemeSet({ themes, defaultTheme: 'light', system: true, ...props }, { isOutermost })
}

describe('readThemeSet', () => {
  it('is undefined for a provider with no themes, which keeps behaving as it did', () => {
    expect(readThemeSet({ theme: {} }, outermost)).toBeUndefined()
    expect(readThemeSet({}, outermost)).toBeUndefined()
  })

  it('throws for a provider that has neither theme nor themes where one is required', () => {
    expect(() => readThemeSet({}, { isOutermost: true, isRequired: true })).toThrow(
      /pass theme or themes/
    )
    expect(readThemeSet({ theme: {} }, { isOutermost: true, isRequired: true })).toBeUndefined()
  })

  it('reads the defaults of a set', () => {
    expect(read({ system: undefined })).toEqual({
      names: ['light', 'dark', 'contrast'],
      defaultTheme: 'light',
      attribute: 'data-theme',
      storageKey: 'umber-theme',
      // Following the device is off until `system` or a `'system'` default turns it on.
      system: undefined,
      colorSchemes: { light: 'light', dark: 'dark' },
      switchKey: undefined,
      hasColorSchemes: false,
    })
  })

  it('takes the color scheme of a name from colorSchemes, else from light, dark and the system names', () => {
    const settings = read({
      themes: { day: {}, night: {}, contrast: {}, light: {} },
      defaultTheme: 'system',
      system: { light: 'day', dark: 'night' },
      colorSchemes: { contrast: 'light dark', light: 'dark' },
    })
    expect(settings?.colorSchemes).toEqual({
      day: 'light',
      night: 'dark',
      contrast: 'light dark',
      light: 'dark',
    })
    expect(settings?.hasColorSchemes).toBe(true)
  })

  it('takes attribute, storageKey and switchKey of a nested provider', () => {
    const settings = read({ attribute: 'data-mode', storageKey: 'k', switchKey: 'panel' }, false)
    expect(settings).toMatchObject({
      attribute: 'data-mode',
      storageKey: 'k',
      switchKey: 'panel',
    })
  })

  it('stores the choice of a switch under umber-theme:<switchKey> unless storageKey says otherwise', () => {
    expect(read({ switchKey: 'panel' }, false)?.storageKey).toBe('umber-theme:panel')
    expect(read({}, false)?.storageKey).toBe('umber-theme')
  })

  it('takes a theme that is the name to show, in the outermost provider too', () => {
    expect(() => read({ theme: 'dark' })).not.toThrow()
    expect(() => read({ theme: 'dark' }, false)).not.toThrow()
  })

  it.each([
    [{ theme: {} }, /with themes it is the name to show/],
    [{ theme: 'nope' }, /theme "nope" must be one of/],
    [{ isRoot: true }, /isRoot cannot be used with themes/],
    [{ colorScheme: 'dark' as const }, /use colorSchemes/],
    [{ themes: {} }, /at least one theme/],
    [{ themes: { 'a b': {} } }, /letters, digits/],
    [{ themes: { system: {}, light: {} } }, /keyword of defaultTheme/],
    [{ defaultTheme: 'nope' }, /defaultTheme must be one of/],
    [{ defaultTheme: 'system', themes: { light: {} } }, /needs both names of system/],
    [{ attribute: 'theme' }, /attribute must be/],
  ])('throws a TypeError for %j', (props, message) => {
    expect(() => read(props as ThemeSetProps)).toThrow(TypeError)
    expect(() => read(props as ThemeSetProps)).toThrow(message)
  })

  it('throws for a switchKey on the outermost provider, and for one that is not a non-empty string', () => {
    expect(() => read({ switchKey: 'panel' })).toThrow(/switchKey is for a nested provider/)
    expect(() => read({ switchKey: '' }, false)).toThrow(/switchKey must be a non-empty string/)
    expect(() => read({ switchKey: 3 as unknown as string }, false)).toThrow(/non-empty string/)
    expect(() => readThemeSet({ themes, defaultTheme: 'system' }, nested)).not.toThrow()
  })
})

describe('the default of a follower', () => {
  const follow = (props: ThemeSetProps, inheritedDefault?: string) =>
    readThemeSet({ themes, ...props }, { isOutermost: false, inheritedDefault })

  it('takes the default of the switch above when it was given none', () => {
    expect(follow({}, 'dark')?.defaultTheme).toBe('dark')
    expect(follow({}, 'system')?.defaultTheme).toBe('system')
  })

  it('keeps a default it was given (even when it is not the switch above), and ignores the inherited one on the outermost provider', () => {
    expect(follow({ defaultTheme: 'light' }, 'light')?.defaultTheme).toBe('light')
    expect(follow({ defaultTheme: 'contrast' }, 'light')?.defaultTheme).toBe('contrast')
    expect(
      readThemeSet(
        { themes, defaultTheme: 'dark' },
        { isOutermost: true, inheritedDefault: 'light' }
      )?.defaultTheme
    ).toBe('dark')
  })

  it('throws where there is no default to take: a switchKey, and a follower with nothing above', () => {
    expect(() => follow({ switchKey: 'panel' }, 'light')).toThrow(
      /defaultTheme is required on a provider with a switchKey/
    )
    expect(() => follow({})).toThrow(/no provider with themes is above/)
  })

  it('gives the outermost provider with none the implicit default: system when it follows the device, else the first', () => {
    const implicit = (props: ThemeSetProps) =>
      readThemeSet(props, { isOutermost: true, inheritedDefault: 'light' })?.defaultTheme
    expect(implicit({ themes })).toBe('light')
    expect(implicit({ themes, system: false })).toBe('light')
    expect(implicit({ themes, system: true })).toBe('system')
    expect(implicit({ themes: { pink: {}, blue: {} } })).toBe('pink')
    expect(
      implicit({ themes: { day: {}, night: {} }, system: { light: 'day', dark: 'night' } })
    ).toBe('system')
    expect(readImplicitDefault(['a'], undefined)).toBe('a')
  })

  it('follows the device only with `system` or a system default, and needs both of its names', () => {
    const system = (props: ThemeSetProps) => readThemeSet(props, { isOutermost: true })?.system
    const pair = { light: 'light', dark: 'dark' }
    expect(system({ themes, defaultTheme: 'dark' })).toBeUndefined()
    expect(system({ themes, defaultTheme: 'dark', system: false })).toBeUndefined()
    expect(system({ themes, defaultTheme: 'dark', system: true })).toEqual(pair)
    expect(system({ themes, defaultTheme: 'system' })).toEqual(pair)
    expect(() => system({ themes: { pink: {} }, system: true })).toThrow(/system needs both names/)
  })

  it('gives a follower with no `system` the one of the switch above, when its themes have both', () => {
    const inheritedSystem = { light: 'light', dark: 'dark' }
    const follower = (props: ThemeSetProps, switchKey?: string) =>
      readThemeSet(
        { themes, ...props, switchKey },
        { isOutermost: false, inheritedDefault: 'light', inheritedSystem }
      )?.system
    expect(follower({})).toBe(inheritedSystem)
    expect(follower({ themes: { light: {} } })).toBeUndefined()
    expect(follower({ defaultTheme: 'light' }, 'panel')).toBeUndefined()
  })

  it('checks the inherited default against its own names', () => {
    expect(() => follow({}, 'sepia')).toThrow(/defaultTheme must be one of/)
    expect(() => follow({ themes: { light: {} } }, 'system')).toThrow(/needs both names of system/)
  })

  it('leaves the default of a follower open in a draft, to complete where the tree is known', () => {
    const draft = readThemeSetDraft({ themes }, { isOutermost: false })
    expect(draft?.defaultTheme).toBeUndefined()
    expect(completeThemeSet(draft as NonNullable<typeof draft>, 'dark').defaultTheme).toBe('dark')
    expect(readThemeSetDraft({ theme: {} }, nested)).toBeUndefined()
  })
})

describe('the names a set shows', () => {
  const settings = (props: ThemeSetProps = {}, isOutermost = true) =>
    read(props, isOutermost) as NonNullable<ReturnType<typeof read>>

  it('names the default theme of a set as its default, or the light choice of system', () => {
    expect(readDefaultName(settings())).toBe('light')
    expect(readDefaultName(settings({ defaultTheme: 'system' }))).toBe('light')
    expect(readDefaultName(settings({ defaultTheme: 'contrast' }))).toBe('contrast')
  })

  it('shows the dark choice of system while the switch follows a dark device, else the light one', () => {
    const system = settings({ defaultTheme: 'system' })
    expect(readShownName(system, 'system', true)).toBe('dark')
    expect(readShownName(system, 'system', false)).toBe('light')
    expect(readShownName(system, 'contrast', true)).toBe('contrast')
    expect(readShownName(settings({ defaultTheme: 'dark' }), 'system')).toBe('light')
  })

  it('writes system itself under a named default, and nothing under a system one', () => {
    expect(readSwitchAttribute(settings({ defaultTheme: 'contrast' }), 'system')).toBe('system')
    expect(readSwitchAttribute(settings({ defaultTheme: 'system' }), 'system')).toBeUndefined()
  })

  it('renders the attribute of a switch: the chosen name, else the default, none for system', () => {
    expect(readSwitchAttribute(settings(), 'dark')).toBe('dark')
    expect(readSwitchAttribute(settings(), undefined)).toBe('light')
    expect(readSwitchAttribute(settings({ defaultTheme: 'system' }), undefined)).toBeUndefined()
    expect(readSwitchAttribute(settings({ defaultTheme: 'system' }), 'dark')).toBe('dark')
  })

  it('reads the name a store holds against the names of the set', () => {
    expect(readKnownName(settings(), 'dark')).toBe('dark')
    expect(readKnownName(settings(), 'sepia')).toBeUndefined()
    expect(readKnownName(settings(), undefined)).toBeUndefined()
    expect(readShownName(settings({ defaultTheme: 'contrast' }), 'dark')).toBe('dark')
    expect(readShownName(settings({ defaultTheme: 'contrast' }), 'sepia')).toBe('contrast')
    expect(readShownName(settings({ defaultTheme: 'system' }), undefined)).toBe('light')
  })
})
