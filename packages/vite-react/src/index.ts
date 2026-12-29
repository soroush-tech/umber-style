import { createUmber } from '@umber-style/compiler/vite'
import type { Plugin } from 'vite'

/**
 * The Vite plugin that writes the static base class of each exported styled component to CSS in
 * `vite build`. It has no options: it finds the module of the app that calls `configure` by its
 * `plugins: [compiled()]`, from `@umber-style/vite-react/runtime`, with which the run time does not write
 * those classes again. Development is not changed.
 */
export function umber(): Plugin {
  return createUmber('react')
}
