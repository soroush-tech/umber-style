// @vitest-environment node
// The exports of `@umber-style/react-hybrid`: every file they name exists, and the conditions switch the
// platform and the types.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as binding from '@umber-style/react'
import * as nativeBinding from '@umber-style/react-native'
import * as web from './index'
import * as native from './index.native'
import * as server from './index.server'

type Target = string | { [condition: string]: Target }

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, Target>
  publishConfig: { exports: Record<string, Target> }
}

const collectTargets = (target: Target): string[] =>
  typeof target === 'string' ? [target] : Object.values(target).flatMap(collectTargets)

describe('@umber-style/react-hybrid', () => {
  it('gives the React binding on the web and in server components, under the same names', () => {
    for (const own of [web, server]) {
      expect(Object.keys(own).sort()).toEqual(Object.keys(binding).sort())
      expect(own.styled).toBe(binding.styled)
    }
  })

  it('gives the React Native binding, and a ThemeScript that renders nothing', () => {
    expect(native.ThemeScript()).toBeNull()
    for (const [name, value] of Object.entries(nativeBinding)) {
      expect((native as Record<string, unknown>)[name]).toBe(value)
    }
  })

  it('has a file for every export, and publishes the same subpaths', () => {
    for (const target of Object.values(manifest.exports).flatMap(collectTargets)) {
      expect(existsSync(fileURLToPath(new URL(`../${target}`, import.meta.url)))).toBe(true)
    }
    expect(Object.keys(manifest.publishConfig.exports)).toEqual(Object.keys(manifest.exports))
  })

  it('switches the platform and the types by export condition', () => {
    // The `react-server` condition is first, with its own types: under the custom condition the compiler
    // reads `shared.server.ts` (`useTheme` and `readTheme`), else the `types` condition reads the shared
    // types, and a bundler skips `types`. Under `react-native` the types are `shared.native.ts`: the shared
    // types with the React Native binding loaded, which fills the `native` part.
    expect(manifest.exports['.']).toEqual({
      'react-server': { types: './src/shared.server.ts', default: './src/index.server.ts' },
      'react-native': { types: './src/shared.native.ts', default: './src/index.native.ts' },
      types: './src/shared.ts',
      default: './src/index.ts',
    })
  })
})
