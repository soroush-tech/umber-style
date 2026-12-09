import { isDevelopment } from '../dev'
import { readSharedState } from '../state'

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
}

/** The part of an element that the store reads its attribute from. */
export interface SwitchElement {
  getAttribute(name: string): string | null
}

/** The client-side store of the chosen name of each switch. */
export interface ThemeSwitchStore {
  /** Tells the store that a provider holds the switch `key`, with these names; returns the call that takes it back. */
  register(key: string, registration: SwitchRegistration): () => void
  /** The name the switch of `key` shows: the controlled name of its provider, else the chosen one, or undefined until one is chosen or adopted. */
  read(key: string): string | undefined
  /** Calls `listener` when the name of `key` changes; returns the call that stops it. */
  subscribe(key: string, listener: () => void): () => void
  /** Chooses `name` for `key`: remembers it, stores it in `localStorage` (when it can) and tells the listeners. An unknown name or key is a warning in development and is ignored. */
  set(key: string, name: string): void
  /** Takes the stored name of `key` when it is one of its names, else the one that the attribute `attribute` of `element` holds: what the script put there before the first paint, or what a page with no script stored. */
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

/** The value stored under `key`, or null when there is none or the storage cannot be read. */
function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Makes a store with nothing chosen. */
export function createThemeSwitchStore(): ThemeSwitchStore {
  const registrations = new Map<string, SwitchRegistration>()
  const chosen = new Map<string, string>()
  const listeners = new Map<string, Set<() => void>>()
  const duplicated = new Set<string>()

  const assign = (key: string, name: string): void => {
    chosen.set(key, name)
    for (const listener of listeners.get(key) ?? []) listener()
  }

  const notifyIfChanged = (key: string, before: string | undefined): void => {
    if (read(key) === before) return
    for (const listener of listeners.get(key) ?? []) listener()
  }
  const read = (key: string): string | undefined =>
    registrations.get(key)?.controlled ?? chosen.get(key)

  return {
    register(key, registration) {
      if (registrations.has(key) && isDevelopment() && !duplicated.has(key)) {
        duplicated.add(key)
        const holder = key === PAGE_SWITCH_KEY ? 'of the page' : `"${key}" (their switchKey)`
        console.warn(
          `[umber-style] Two mounted ThemeProviders hold the switch ${holder}: the last one to mount holds it.`
        )
      }
      const before = read(key)
      registrations.set(key, registration)
      notifyIfChanged(key, before)
      return () => {
        // A provider that registered the key later has it now.
        if (registrations.get(key) !== registration) return
        const last = read(key)
        registrations.delete(key)
        notifyIfChanged(key, last)
      }
    },
    read,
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
        if (isDevelopment()) {
          const holder =
            key === PAGE_SWITCH_KEY
              ? 'of the page (the outermost provider with themes)'
              : `"${key}" (its switchKey)`
          console.warn(
            `[umber-style] useSwitchTheme: no ThemeProvider holds the switch ${holder}, so "${name}" was ignored.`
          )
        }
        return
      }
      if (!registration.names.includes(name)) {
        if (isDevelopment()) {
          const switchName = key === PAGE_SWITCH_KEY ? 'of the page' : `"${key}"`
          console.warn(
            `[umber-style] useSwitchTheme: "${name}" is not one of the names of the switch ${switchName} (${registration.names.join(', ')}), so it was ignored.`
          )
        }
        return
      }
      writeStorage(registration.storageKey, name)
      assign(key, name)
    },
    adopt(key, element, attribute) {
      const registration = registrations.get(key)
      if (registration === undefined) return
      // The stored choice wins: where no script ran (a page rendered only on the client) the attribute is
      // the default, and where it ran the two are the same.
      const stored = readStorage(registration.storageKey)
      const name =
        stored !== null && registration.names.includes(stored)
          ? stored
          : element?.getAttribute(attribute)
      if (name == null || chosen.get(key) === name) return
      if (registration.names.includes(name)) assign(key, name)
    },
    clear() {
      registrations.clear()
      chosen.clear()
      listeners.clear()
      duplicated.clear()
    },
  }
}

/** The store of every copy of the packages in the program: one switch for each key, however many copies are loaded. */
export const themeSwitch = readSharedState('core.theme-switch@1', createThemeSwitchStore)
