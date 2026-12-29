import { fileURLToPath } from 'node:url'
import type { InlineConfig } from 'vite'
import { type BuiltApp, buildApp as buildCompiledApp } from '../../compiler/src/vitest.app'
import { umber } from './index'

export { removeApp, writeApp } from '../../compiler/src/vitest.app'

const source = (file: string): string => fileURLToPath(new URL(file, import.meta.url))

/** `buildApp` of the compiler with `umber()` and the run time of this package, and `more` over the config. */
export function buildApp(root: string, more: InlineConfig = {}): Promise<BuiltApp> {
  return buildCompiledApp(root, {
    plugins: [umber()],
    resolve: {
      alias: {
        '@umber-style/react': source('../../react/src/index.ts'),
        '@umber-style/vite-react/runtime': source('./runtime.ts'),
      },
    },
    ...more,
  })
}
