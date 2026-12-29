import type { Plugin } from 'vite'
import { createCompilePlugin } from './compile'

/** The options of `umber()`. */
export interface UmberOptions {
  /**
   * The installed packages that `compiled` or `configure` of the app come through: names, or patterns such as
   * `@scope/*`. Not needed when the app imports both from UmberStyle itself. The components of these packages
   * are not compiled.
   */
  packages?: readonly string[]
}

/**
 * The Vite plugin of the package of `binding`, `@umber-style/vite-<binding>`, which gives its app
 * `compiled()` from its `/runtime` entry.
 */
export function createUmber(binding: 'react' | 'vue', { packages }: UmberOptions = {}): Plugin {
  return createCompilePlugin({
    name: `umber-style:${binding}`,
    binding: `@umber-style/${binding}`,
    umbrellas: [`umber-style/${binding}`],
    runtime: `@umber-style/vite-${binding}/runtime`,
    packages,
  })
}
