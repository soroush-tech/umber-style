import type { Cache, CachePlugin } from '@umber-style/core'
import { readStyledDefinition } from '@umber-style/core/internal'
import { type AdoptedSheet, createAdoptedSheet } from './adoptedSheet'
import { createKnownBases, PLAN, type PlannedOptions } from './knownBases'

export type { CachePlugin } from '@umber-style/core'

/** What one module of the app, or one CSS file, has of the static bases, as a cache takes it. */
export interface CompiledModule {
  readonly classes: readonly string[]
  readonly keyframes: readonly string[]
  readonly variables: readonly string[]
}

/** What each CSS file of a build holds, by its name in the manifest of Vite: the text of `.vite/umber.json`. */
export type CompiledStyles = Readonly<Record<string, CompiledModule>>

/** The caches of a page or of a server, and what they were told is in the CSS files. */
interface Side {
  readonly caches: Cache[]
  readonly modules: CompiledModule[]
}

// All only grow: a module may register, and a server may call `leaveOut`, before the cache is made or after it.
// A process may have both sides, as a test has: what a page has loaded is no reason for a server to leave it out.
const page: Side = { caches: [], modules: [] }
const server: Side = { caches: [], modules: [] }
const sheets: AdoptedSheet[] = []
// Every class of the modules of the page.
const compiledClasses = new Set<string>()
// The classes that each cache was told of, and the bases found among them.
const bases = createKnownBases()

/** Tells `cache` that the rules of `module` are written, and which variables they read. */
function markWritten(cache: Cache, { classes, keyframes, variables }: CompiledModule): void {
  bases.mark(cache, classes)
  for (const name of keyframes) cache.insertOnce(`@keyframes:${name}`, [])
  cache.markUsed(variables)
}

/** Keeps `module` for `side` and marks it in each cache there is. */
function addModule(side: Side, module: CompiledModule): void {
  side.modules.push(module)
  for (const cache of side.caches) markWritten(cache, module)
}

/**
 * Whether this is a production build. Read in a `try`, as a bundler replaces `process.env.NODE_ENV` in a
 * browser, where there is no `process`.
 */
function isProduction(): boolean {
  try {
    return process.env.NODE_ENV === 'production'
  } catch {
    return false
  }
}

/**
 * The plugin of `configure({ plugins: [compiled()] })` for an app built with the plugin of
 * the same package. In a browser, in a production build, the rules that the run time writes go
 * into an adopted style sheet, which stands after every CSS file, also one that arrives late, and so does
 * a copy of the rules of components that a server sent; and the classes that the CSS files hold are neither
 * worked out nor written again. In development, on a server that does not call `leaveOut` and in a browser with no
 * adopted style sheets it changes nothing.
 */
export function compiled(): CachePlugin {
  return {
    name: 'compiled',
    declaration: () => undefined,
    createSheet(target, { onReject }) {
      if (!isProduction() || !('adoptedStyleSheets' in target)) return undefined
      const sheet = createAdoptedSheet(target, onReject, compiledClasses)
      sheets.push(sheet)
      return sheet
    },
    connect(cache) {
      const side = typeof document === 'undefined' ? server : page
      side.caches.push(cache)
      for (const module of side.modules) markWritten(cache, module)
    },
    findBase: bases.find,
    takeServerRules(rules, sheet) {
      sheets.find((own) => own === sheet)?.copy(rules)
    },
  }
}

/**
 * Internal to the build: the code that the plugin generates calls it, an app does not. Says that the CSS
 * files of the page hold the rules of `classes` and the `@keyframes` rules of the animations `keyframes`,
 * which read `variables`. Does nothing on a server, which writes every rule itself.
 */
export function registerCompiled(
  classes: readonly string[],
  keyframes: readonly string[],
  variables: readonly string[]
): void {
  if (typeof document === 'undefined') return
  for (const name of classes) compiledClasses.add(name)
  for (const sheet of sheets) sheet.dropCompiled()
  addModule(page, { classes, keyframes, variables })
}

/**
 * Leaves the static styles of the CSS files `files` out of the HTML that this server renders from now on. Call it
 * once, when the server starts, with `styles`, the content of `.vite/umber.json` of the build for the browser, and the
 * names that the files have there. Every page has to link all of `files`: a component has no static style on a page
 * that does not. A name that `styles` does not have changes nothing, and neither does a call in a browser.
 */
export function leaveOut(styles: CompiledStyles, files: readonly string[]): void {
  if (typeof document !== 'undefined') return
  for (const file of files) {
    const module = styles[file]
    if (module !== undefined) addModule(server, module)
  }
}

/**
 * Internal to the build: the code that the plugin generates calls it, an app does not. Tells `component`,
 * made by `styled` and not rendered yet, which class its base has and where its styles that read props
 * start, and returns it. Anything else is returned as it is.
 */
export function withPlan<C>(component: C, stamp: string, leading: string, propsFrom?: number): C {
  const definition = readStyledDefinition(component)
  if (definition) {
    const options: PlannedOptions = { ...definition.options, [PLAN]: { stamp, leading, propsFrom } }
    definition.options = options
  }
  return component
}
