import type { Cache, CachePlugin } from '@umber-style/core'
import { markCompiled, withKnownPlan } from '@umber-style/core/internal'
import { createAdoptedSheet } from './adoptedSheet'

export type { CachePlugin } from '@umber-style/core'

/** What one module of the app has in the CSS files, as a cache takes it. */
interface CompiledModule {
  readonly classes: readonly string[]
  readonly keyframes: readonly string[]
  readonly variables: readonly string[]
}

// Both only grow, and only in a browser: a module may register before the cache is made or after it.
const caches: Cache[] = []
const modules: CompiledModule[] = []

/** Tells `cache` that the rules of `module` are written, and which variables they read. */
function markWritten(cache: Cache, { classes, keyframes, variables }: CompiledModule): void {
  markCompiled(cache, classes)
  for (const name of keyframes) cache.insertOnce(`@keyframes:${name}`, [])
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
  const module = { classes, keyframes, variables }
  modules.push(module)
  for (const cache of caches) markWritten(cache, module)
}

/**
 * Internal to the build: the code that `umber()` generates calls it, an app does not. Tells `component`,
 * made by `styled`, which class its base has and where its styles that read props start, and returns it.
 */
export function withPlan<C>(component: C, stamp: string, leading: string, propsFrom?: number): C {
  return withKnownPlan(component, { stamp, leading, propsFrom })
}
