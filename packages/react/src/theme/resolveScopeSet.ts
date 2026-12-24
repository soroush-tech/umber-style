import {
  completeThemeSet,
  hashString,
  readDefaultName,
  type ThemeSetSettings,
} from '@umber-style/core/internal'
import type { SystemNames } from '@umber-style/core'
import type { ScopeTheme } from './ProviderScope'

/** A `ScopeSet` whose default is known: what the browser makes the rules of. */
export interface ResolvedSet {
  /** The settings, with the default of the set above where the provider left it open. */
  readonly settings: ThemeSetSettings
  /** The theme each name was given, as plain data. */
  readonly plains: Readonly<Record<string, object>>
}

/**
 * What a provider's `theme` stands for once the default of the set above is known: its set with the default
 * (a follower given none takes `inheritedDefault`; none to take is a `TypeError`), the theme with a class named
 * by that default too (the same props under another default are other rules, and a style element is told by its
 * `href`), and `given`, the theme of the default's name, which a draft did not send. Undefined for a provider
 * with no `themes`.
 */
export function resolveScopeSet(
  theme: ScopeTheme,
  inheritedDefault: string | undefined,
  inheritedSystem?: SystemNames
): { theme: ScopeTheme; set: ResolvedSet; given: object | undefined } | undefined {
  const draft = theme.set
  if (draft === undefined) return undefined
  const settings = completeThemeSet(draft.settings, inheritedDefault, inheritedSystem)
  const set = { settings, plains: draft.plains }
  const { defaultTheme, system } = draft.settings
  if (defaultTheme !== undefined && settings.system === system) {
    return { theme, set, given: undefined }
  }
  const classId = `${theme.classId}-${hashString(JSON.stringify([settings.defaultTheme, settings.system]))}`
  return {
    theme: { ...theme, classId, className: classId + theme.className.slice(theme.classId.length) },
    set,
    given: defaultTheme === undefined ? draft.plains[readDefaultName(settings)] : undefined,
  }
}
