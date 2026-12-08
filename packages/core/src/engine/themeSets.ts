import type { Cache } from '../cacheTypes'
import { createThemeClassName } from '../style'
import {
  createNestedSetBlocks,
  createRootSetBlocks,
  type DeclaredByName,
  hashThemeBlocks,
  type NestedKind,
  readDefaultName,
  type DeepPartial,
  type ThemeSetSettings,
  type Tokens,
} from '../theme'

/** What the theme sets of an engine read from it. */
export interface ThemeSetParts<T> {
  readonly cache: Cache
  /** Gives the engine its base theme when it has none: the default theme of the first set. */
  readonly adoptTheme: (theme: T) => void
  /** The tokens of the engine, which write the declarations of a theme. */
  readonly readTokens: () => Tokens<T>
}

/** The theme sets of an engine: the root set of the outermost provider, and the class of a nested one. */
export function createThemeSets<T extends object>({
  cache,
  adoptTheme,
  readTokens,
}: ThemeSetParts<T>) {
  const declareAll = (themes: Readonly<Record<string, T>>): DeclaredByName => {
    const declared: Record<string, Readonly<Record<string, string>>> = {}
    for (const [name, theme] of Object.entries(themes))
      declared[name] = readTokens().declare(theme as DeepPartial<T>)
    return declared
  }

  /**
   * Declares the theme set `themes` (a whole theme for each name) as the root theme, and returns its id,
   * `<prefix>-root-<hash>`: named by what every name declares, so the same set is the same id.
   */
  const declareRootSet = (settings: ThemeSetSettings, themes: Readonly<Record<string, T>>) => {
    adoptTheme(themes[readDefaultName(settings)])
    const blocks = createRootSetBlocks(settings, declareAll(themes))
    const id = `${cache.prefix}-root-${hashThemeBlocks(blocks)}`
    cache.insertRootSet(id, blocks)
    return id
  }

  /**
   * Registers the class of a nested provider's set and returns its class string (the class, the boundary
   * marker and, for a provider that stays on a name, that name's scheme marker). `themes` is what the
   * provider changes for each name (following), or the whole merged theme of its mode (fixed).
   */
  const declareThemeSet = (
    settings: ThemeSetSettings,
    themes: Readonly<Record<string, T>>,
    kind: NestedKind
  ) => {
    adoptTheme(themes[kind === 'fixed' ? (settings.mode as string) : readDefaultName(settings)])
    const declared = declareAll(themes)
    const id = `${cache.prefix}-theme-${hashThemeBlocks(createNestedSetBlocks('', settings, declared, kind))}`
    cache.insertThemeSet(id, createNestedSetBlocks(id, settings, declared, kind))
    const scheme = kind === 'fixed' ? settings.colorSchemes[settings.mode as string] : undefined
    return createThemeClassName(cache.prefix, id, scheme)
  }

  return { declareRootSet, declareThemeSet }
}
