import type { Cache, CachePlugin } from '@umber-style/core'
import { createAdoptedSheet } from './adoptedSheet'

export type { CachePlugin } from '@umber-style/core'

/** What one module of the app has in the CSS files, as a cache takes it. */
interface CompiledModule {
  /** The ids that the cache keeps its written rules under: the classes, and `@keyframes:<name>`. */
  readonly ids: readonly string[]
  readonly variables: readonly string[]
}

// Both only grow, and only in a browser: a module may register before the cache is made or after it.
const caches: Cache[] = []
const modules: CompiledModule[] = []

/** Tells `cache` that the rules of `module` are written, and which variables they read. */
function markWritten(cache: Cache, { ids, variables }: CompiledModule): void {
  for (const id of ids) cache.insertOnce(id, [])
  cache.markUsed(variables)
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
 * The plugin of `configure({ plugins: [compiled()] })` for an app built with `umber()` of
 * `@umber-style/vite-react`. In a browser, in a production build, the rules that the run time writes go
 * into an adopted style sheet, which stands after every CSS file, also one that arrives late; and the
 * classes that the CSS files hold are not written again. In development, on a server and in a browser with
 * no adopted style sheets it changes nothing.
 */
export function compiled(): CachePlugin {
  return {
    name: 'compiled',
    declaration: () => undefined,
    createSheet: (page, { onReject }) =>
      isProduction() && 'adoptedStyleSheets' in page
        ? createAdoptedSheet(page, onReject)
        : undefined,
    connect(cache) {
      if (typeof document === 'undefined') return
      caches.push(cache)
      for (const module of modules) markWritten(cache, module)
    },
  }
}

/**
 * Internal to the build: the code that `umber()` generates calls it, an app does not. Says that the CSS
 * files of the page hold the rules of `classes` and the `@keyframes` rules of the animations `keyframes`,
 * which read `variables`. Does nothing on a server, which writes every rule itself.
 */
export function registerCompiled(
  classes: readonly string[],
  keyframes: readonly string[],
  variables: readonly string[]
): void {
  if (typeof document === 'undefined') return
  const module = { ids: [...classes, ...keyframes.map((name) => `@keyframes:${name}`)], variables }
  modules.push(module)
  for (const cache of caches) markWritten(cache, module)
}
