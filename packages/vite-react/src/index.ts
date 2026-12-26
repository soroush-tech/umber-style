import type { Plugin } from 'vite'
import { createCompilePlugin } from './compile'

/**
 * The Vite plugin that writes the static base class of each exported styled component to CSS in
 * `vite build`. It has no options: it finds the module of the app that calls `configure` by its
 * `plugins: [compiled()]`, from `@umber-style/vite-react/runtime`, with which the run time does not write
 * those classes again. Development is not changed.
 */
export function umber(): Plugin {
  return createCompilePlugin({
    name: 'umber-style:react',
    binding: '@umber-style/react',
    umbrellas: ['umber-style/react'],
    runtime: '@umber-style/vite-react/runtime',
  })
}
