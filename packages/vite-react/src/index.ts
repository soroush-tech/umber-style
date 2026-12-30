import { createUmber, type UmberOptions } from '@umber-style/compiler/vite'
import type { Plugin } from 'vite'

export type { UmberOptions }

/**
 * The Vite plugin that writes the static base class of each exported styled component to CSS in
 * `vite build`. It finds the module of the app that calls `configure` by its
 * `plugins: [compiled()]`, from `@umber-style/vite-react/runtime`, with which the run time does not write
 * those classes again. Development is not changed. When the app gets `compiled` or `configure` through an
 * installed component library, `packages` names that library.
 */
export function umber(options?: UmberOptions): Plugin {
  return createUmber('react', options)
}
