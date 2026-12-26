import type { Plugin } from 'vite'
import { createCompilePlugin } from './compile'

/** The options of `umber()`. */
export interface UmberOptions {
  /** The module of the app that calls `configure` when it is imported, relative to the root of Vite. */
  setup: string
}

/**
 * The Vite plugin that writes the static base class of each exported styled component to CSS in
 * `vite build`. The run time does not write those classes again: `configure` in the `setup` module needs
 * `plugins: [compiled()]`, from `@umber-style/vite-react/runtime`. Development is not changed.
 */
export function umber({ setup }: UmberOptions): Plugin {
  return createCompilePlugin({
    name: 'umber-style:react',
    binding: '@umber-style/react',
    umbrellas: ['umber-style/react'],
    runtime: '@umber-style/vite-react/runtime',
    setup,
  })
}
