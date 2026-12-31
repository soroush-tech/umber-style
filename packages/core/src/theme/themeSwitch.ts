import { isDevelopment } from '../dev'
import { readSharedState } from '../state'
import { tellChoice } from './choiceListeners'
import { SYSTEM_THEME } from './themeScript'

/** The key of the switch of the page: the outermost provider that has `themes`, whose attribute is on `<html>`. */
export const PAGE_SWITCH_KEY = ''

/**
 * The key of the switch that a provider holds: the page's when `isPage`, else its own `switchKey`; undefined when
 * `hasSwitch` is false (it follows the switch above).
 */
export function readSwitchKey(
  hasSwitch: boolean,
  isPage: boolean,
  switchKey: string | undefined
): string | undefined {
  if (!hasSwitch) return undefined
  return isPage ? PAGE_SWITCH_KEY : switchKey
}

/** What a provider tells the store about its switch. */
export interface SwitchRegistration {
  /** The names that can be chosen. */
  readonly names: readonly string[]
  /** The `localStorage` key that holds the choice. */
  readonly storageKey: string
  /** The name given by the `theme` prop of a controlled provider, which the switch shows whatever is chosen. */
  readonly controlled?: string
  /** Whether the default of the switch is `'system'`: it follows the device while nothing is chosen. */
  readonly isSystem?: boolean
  /** The default name of the switch, which it shows while nothing is chosen. It is never stored. */
  readonly defaultName?: string
  /** Whether the switch can follow the device under a named default too: `'system'` is then a choice it stores. */
  readonly canFollow?: boolean
}

/** The part of an element that the store reads its attribute from. */
export interface SwitchElement {
  getAttribute(name: string): string | null
}

/** The client-side store of the chosen name of each switch. */
export interface ThemeSwitchStore {
  /** Tells the store that a provider holds the switch `key`, with these names; returns the call that takes it back. */
  register(key: string, registration: SwitchRegistration): () => void
  /**
   * The name the switch of `key` is at, for who asks about the switch: `readChosen`, else, under a named
   * default, the default name of its registration. Undefined while no provider holds the key and nothing
   * is chosen.
   */
  read(key: string): string | undefined
  /**
   * What a provider of `key` shows by it: the controlled name of the provider that holds the key, else the
   * chosen one, `'system'` included for a switch that can follow the device. With none chosen it is
   * `'system'` for a switch whose default is that, else undefined: each provider then shows its own default.
   */
  readChosen(key: string): string | undefined
  /**
   * The names that can be chosen in the switch of `key`, and `'system'` last when it can follow the device;
   * empty while no provider holds it. The same array until a provider registers the key again.
   */
  readNames(key: string): readonly string[]
  /** Calls `listener` when what `read` or `readNames` gives for `key` changes; returns the call that stops it. */
  subscribe(key: string, listener: () => void): () => void
  /**
   * Chooses `name` for `key`: remembers it, stores it in `localStorage` (when it can) and tells the listeners.
   * `'system'`, for a switch that can follow the device, is stored too under a named default, and under a
   * system default removes the stored name instead. An unknown name or key is a warning in development and is
   * ignored.
   */
  set(key: string, name: string): void
  /**
   * Takes the stored name of `key` when it is one of its names (or `'system'` under a named default), else,
   * for a switch with a named default, the one that the attribute `attribute` of `element` holds. An
   * attribute that holds a default of the switch, the one now or an earlier one, is no choice.
   */
  adopt(key: string, element: SwitchElement | null, attribute: string): void
  /** Forgets every registration, name and listener: for tests, which start from nothing. */
  clear(): void
}

/** Writes `value` to `localStorage` under `key`; a blocked or missing storage is left alone. */
function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // The choice stays in memory for this page.
  }
}

/** Takes `key` out of `localStorage`; a blocked or missing storage is left alone. */
function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // The page follows the device all the same, from what is in memory.
  }
}

/** The value stored under `key`, or null when there is none or the storage cannot be read. */
function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Whether `'system'` can be chosen in the switch of `registration`. */
function canFollowDevice(registration: SwitchRegistration | undefined): boolean {
  return Boolean(registration?.isSystem || registration?.canFollow)
}

/** Keeps a choice of `'system'` in the switch of `registration`. */
function storeSystem({ isSystem, storageKey }: SwitchRegistration): void {
  // Under a system default it is what nothing stored means; under a named one it has to be kept.
  if (isSystem) removeStorage(storageKey)
  else writeStorage(storageKey, SYSTEM_THEME)
}

/**
 * Tells the plugins what the switch of `registration` has stored: `name`, or none, which is also what
 * `'system'` under a system default is. A controlled provider shows no choice, so nothing is told of it.
 */
function tellStored(
  { controlled, isSystem, storageKey }: SwitchRegistration,
  name: string | undefined
): void {
  if (controlled !== undefined) return
  tellChoice(storageKey, isSystem && name === SYSTEM_THEME ? undefined : name)
}

/** Says in development that `name` was chosen for a switch that no provider holds. */
function warnNoHolder(key: string, name: string): void {
  if (!isDevelopment()) return
  const holder =
    key === PAGE_SWITCH_KEY
      ? 'of the page (the outermost provider with themes)'
      : `"${key}" (its switchKey)`
  console.warn(
    `[umber-style] useSwitchTheme: no ThemeProvider holds the switch ${holder}, so "${name}" was ignored.`
  )
}

/** Says in development that `name` is none of the `names` of the switch of `key`. */
function warnUnknownName(key: string, name: string, names: readonly string[]): void {
  if (!isDevelopment()) return
  const switchName = key === PAGE_SWITCH_KEY ? 'of the page' : `"${key}"`
  console.warn(
    `[umber-style] useSwitchTheme: "${name}" is not one of the names of the switch ${switchName} (${names.join(', ')}), so it was ignored.`
  )
}

/** Makes a store with nothing chosen. */
export function createThemeSwitchStore(): ThemeSwitchStore {
  const registrations = new Map<string, SwitchRegistration>()
  const chosen = new Map<string, string>()
  const listeners = new Map<string, Set<() => void>>()
  const duplicated = new Set<string>()
  // Every default name that each key was registered with: what an element's attribute may hold unchosen.
  const defaults = new Map<string, Set<string>>()

  // What `readNames` gives for each registration: made once, so that a reader gets the same array.
  const namesByRegistration = new WeakMap<SwitchRegistration, readonly string[]>()
  const none: readonly string[] = []

  const tell = (key: string): void => {
    for (const listener of listeners.get(key) ?? []) listener()
  }

  const assign = (key: string, name: string): void => {
    chosen.set(key, name)
    tell(key)
  }

  const readChosen = (key: string): string | undefined => {
    const registration = registrations.get(key)
    const name = registration?.controlled ?? chosen.get(key)
    if (name === undefined) return registration?.isSystem ? SYSTEM_THEME : undefined
    // A chosen 'system' is no name of a switch that cannot follow the device.
    if (name !== SYSTEM_THEME) return name
    return canFollowDevice(registration) ? name : undefined
  }

  const read = (key: string): string | undefined =>
    readChosen(key) ?? registrations.get(key)?.defaultName

  const readNames = (key: string): readonly string[] => {
    const registration = registrations.get(key)
    if (registration === undefined) return none
    return namesByRegistration.get(registration) as readonly string[]
  }

  /** What a reader of `key` can see, as text. */
  const describe = (key: string): string =>
    JSON.stringify([read(key), readChosen(key), readNames(key)])

  const notifyIfChanged = (key: string, before: string): void => {
    if (describe(key) !== before) tell(key)
  }

  return {
    register(key, registration) {
      if (registrations.has(key) && isDevelopment() && !duplicated.has(key)) {
        duplicated.add(key)
        const holder = key === PAGE_SWITCH_KEY ? 'of the page' : `"${key}" (their switchKey)`
        console.warn(
          `[umber-style] Two mounted ThemeProviders hold the switch ${holder}: the last one to mount holds it.`
        )
      }
      const before = describe(key)
      const { names } = registration
      const offered = canFollowDevice(registration) ? [...names, SYSTEM_THEME] : names
      namesByRegistration.set(registration, offered)
      registrations.set(key, registration)
      const { defaultName } = registration
      if (defaultName !== undefined) {
        defaults.set(key, (defaults.get(key) ?? new Set()).add(defaultName))
      }
      notifyIfChanged(key, before)
      return () => {
        // A provider that registered the key later has it now.
        if (registrations.get(key) !== registration) return
        const last = describe(key)
        registrations.delete(key)
        notifyIfChanged(key, last)
      }
    },
    read,
    readChosen,
    readNames,
    subscribe(key, listener) {
      const set = listeners.get(key) ?? new Set()
      listeners.set(key, set)
      set.add(listener)
      return () => {
        set.delete(listener)
      }
    },
    set(key, name) {
      const registration = registrations.get(key)
      if (registration === undefined) {
        warnNoHolder(key, name)
        return
      }
      if (name === SYSTEM_THEME && canFollowDevice(registration)) storeSystem(registration)
      else if (registration.names.includes(name)) writeStorage(registration.storageKey, name)
      else {
        warnUnknownName(key, name, registration.names)
        return
      }
      assign(key, name)
      tellStored(registration, name)
    },
    adopt(key, element, attribute) {
      const registration = registrations.get(key)
      if (registration === undefined) return
      // A system default stores no 'system' and takes no attribute: what is there is no choice, and the
      // provider removes it.
      const { names, storageKey, isSystem } = registration
      const offered = isSystem ? names : readNames(key)
      // The stored choice wins: where the script ran, the two are the same.
      const stored = readStorage(storageKey)
      let written = isSystem ? undefined : element?.getAttribute(attribute)
      // A default in the attribute was written, not chosen: `read` gives the default of now by itself.
      if (written != null && defaults.get(key)?.has(written)) written = undefined
      const name = stored !== null && offered.includes(stored) ? stored : written
      const choice = name != null && offered.includes(name) ? name : undefined
      tellStored(registration, choice)
      if (choice !== undefined && chosen.get(key) !== choice) assign(key, choice)
    },
    clear() {
      registrations.clear()
      chosen.clear()
      listeners.clear()
      duplicated.clear()
      defaults.clear()
    },
  }
}

/** The store of every copy of the packages in the program: one switch for each key, however many copies are loaded. */
export const themeSwitch = readSharedState('core.theme-switch@3', createThemeSwitchStore)
