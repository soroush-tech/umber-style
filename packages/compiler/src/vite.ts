import type { Plugin } from 'vite'
import { createCompilePlugin } from './compile'

/**
 * The Vite plugin of the package of `binding`, `@umber-style/vite-<binding>`, which gives its app
 * `compiled()` from its `/runtime` entry.
 */
export function createUmber(binding: 'react' | 'vue'): Plugin {
  return createCompilePlugin({
    name: `umber-style:${binding}`,
    binding: `@umber-style/${binding}`,
    umbrellas: [`umber-style/${binding}`],
    runtime: `@umber-style/vite-${binding}/runtime`,
  })
}
