import type { Cache, RootInsertOptions } from '../cacheTypes'
import { isProduction } from '../dev'
import { createThemeClassName, type SchemeName } from '../style'
import {
  createNestedSetBlocks,
  createRootSetBlocks,
  type DeclaredByName,
  hashThemeBlocks,
  type NestedKind,
  readDefaultName,
  SYSTEM_THEME,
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
  const warned = new Set<string>()

  /** Warns once, in development and in tests (anywhere but production), for each part that keeps its real value (`asIs`) and is not the same in every theme: no variable carries it, so a switch cannot change it in the CSS. */
  const warnKept = (themes: Readonly<Record<string, T>>): void => {
    if (isProduction()) return
    const kept = Object.entries(themes).map(
      ([name, theme]) => [name, readTokens().readKept(theme as DeepPartial<T>)] as const
    )
    const paths = new Set(kept.flatMap(([, parts]) => Object.keys(parts)))
    const differing = [...paths].filter((path) =>
      kept.some(([, parts]) => JSON.stringify(parts[path]) !== JSON.stringify(kept[0][1][path]))
    )
    const message = `[${cache.prefix}] The themes of one ThemeProvider differ in a part that is not a variable (asIs): ${differing.join(', ')}. A switch of the theme changes variables only, so that part is right after the page renders again, not at the first paint. Give it a variable (the default mode) or a CSS condition instead.`
    if (differing.length === 0 || warned.has(message)) return
    warned.add(message)
    console.warn(message)
  }

  const declareAll = (themes: Readonly<Record<string, T>>): DeclaredByName => {
    warnKept(themes)
    const declared: Record<string, Readonly<Record<string, string>>> = {}
    for (const [name, theme] of Object.entries(themes))
      declared[name] = readTokens().declare(theme as DeepPartial<T>)
    return declared
  }

  /** Tells the cache the set of the page, for the conditions that read its attribute and the scheme of each name. */
  const registerThemeSet = (settings: ThemeSetSettings): void => {
    const { attribute, colorSchemes, defaultTheme, system } = settings
    const schemes: Record<string, SchemeName> = {}
    for (const [name, scheme] of Object.entries(colorSchemes)) {
      if (scheme === 'light' || scheme === 'dark') schemes[name] = scheme
    }
    const isSystem = defaultTheme === SYSTEM_THEME
    cache.registerThemeSet({
      attribute,
      schemes,
      defaultName: isSystem ? undefined : defaultTheme,
      system: isSystem ? system : undefined,
      follow: isSystem ? undefined : system,
    })
  }

  /**
   * Declares the theme set `themes` (a whole theme for each name) as the root theme, and returns its id,
   * `<prefix>-root-<hash>`: named by what every name declares, so the same set is the same id.
   */
  const declareRootSet = (
    settings: ThemeSetSettings,
    themes: Readonly<Record<string, T>>,
    options?: RootInsertOptions
  ) => {
    registerThemeSet(settings)
    adoptTheme(themes[readDefaultName(settings)])
    const blocks = createRootSetBlocks(settings, declareAll(themes))
    const id = `${cache.prefix}-root-${hashThemeBlocks(blocks)}`
    cache.insertRootSet(id, blocks, options)
    return id
  }

  /**
   * Registers the class of a nested provider's set and returns its class string (the class and the boundary
   * marker). `themes` is what the provider changes for each name (following), or the whole merged theme of
   * each name (switch), whose `inherited` are the whole themes that the provider above can show: the
   * variables that are the same in all of them and in every name are left to it.
   */
  const declareThemeSet = (
    settings: ThemeSetSettings,
    themes: Readonly<Record<string, T>>,
    kind: NestedKind,
    inherited: readonly T[] = []
  ) => {
    adoptTheme(themes[readDefaultName(settings)])
    const declared = declareAll(themes)
    const above = inherited.map((theme) => readTokens().declare(theme as DeepPartial<T>))
    const id = `${cache.prefix}-theme-${hashThemeBlocks(createNestedSetBlocks('', settings, declared, kind, above))}`
    cache.insertThemeSet(id, createNestedSetBlocks(id, settings, declared, kind, above))
    return createThemeClassName(cache.prefix, id)
  }

  return { declareRootSet, declareThemeSet, registerThemeSet }
}
