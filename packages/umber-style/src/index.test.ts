// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as core from '@umber-style/core'
import * as react from './react'
import * as reactNative from './react-native'
import * as reactServer from './react.server'
import * as vue from './vue'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, Target>
  dependencies?: Record<string, string>
}

type Target = string | { [condition: string]: Target }

/** The files that an exports target points at, through any nesting of conditions. */
function collectTargets(target: Target): string[] {
  return typeof target === 'string' ? [target] : Object.values(target).flatMap(collectTargets)
}

describe('the entries of umber-style', () => {
  it('the react-server entry exposes createStyle too (it re-exports the package, which picks its own build)', () => {
    expect(reactServer).toHaveProperty('createStyle')
    expect(reactServer).toHaveProperty('Global')
  })

  it('each binding exposes createStyle and the default style', () => {
    const names = [
      'createStyle',
      'styled',
      'ThemeProvider',
      'useTheme',
      'StyleSheet',
      'useStyle',
      'apply',
      'css',
      'themeClass',
      'configure',
      'keyframes',
      'globalStyles',
      'Global',
    ]
    for (const binding of [react, reactNative, vue]) {
      for (const name of names) expect(binding).toHaveProperty(name)
    }
    for (const binding of [react, reactNative, reactServer]) {
      for (const name of ['withTheme', 'withStyle']) expect(binding).toHaveProperty(name)
    }
    for (const binding of [react, vue]) expect(binding).toHaveProperty('getEngine')
    for (const binding of [react, reactNative, vue]) {
      for (const name of ['ThemeScope', 'useThemeClass']) expect(binding).toHaveProperty(name)
    }
    for (const binding of [react, reactNative]) expect(binding).toHaveProperty('ThemeContext')
    for (const binding of [react, reactNative, vue]) expect(binding).toHaveProperty('CacheProvider')
    for (const binding of [react, reactNative, vue]) {
      for (const name of [
        'alpha',
        'at',
        'multiply',
        'divide',
        'add',
        'subtract',
        'negate',
        'rem',
        'px',
        'ms',
        's',
        'deg',
        'turn',
        'em',
      ]) {
        expect(binding).toHaveProperty(name)
      }
    }
    // The marks of a theme and the cache of a page, in every binding and in the server build, from one place.
    for (const binding of [react, reactNative, reactServer, vue]) {
      for (const name of ['createCache', 'defineTheme', 'variable', 'fallback', 'val', 'asIs']) {
        expect(binding).toHaveProperty(name)
      }
    }
    expect(react.createCache).toBe(vue.createCache)
    expect(react.createCache).toBe(reactNative.createCache)
    expect(react.createCache).toBe(reactServer.createCache)
    expect(react.asIs).toBe(core.asIs)
    expect(react.defineTheme).toBe(core.defineTheme)
    expect(String(react.alpha('red', 0.5))).toBe('color-mix(in srgb, red 50%, transparent)')
    expect(react.alpha('red', 1)).toBe('red')
    expect(reactNative.alpha('#fff', 1)).toBe('#fff')
    expect(reactNative.alpha('#fff', 0.5)).toBe('rgba(255, 255, 255, 0.5)')
  })

  it('re-exports the umbrella of each platform on the paths of that platform', async () => {
    const pairs: [object, object][] = [
      [react, await import('react-umber')],
      [reactServer, await import('react-umber')],
      [await import('./react-hybrid'), await import('react-hybrid-umber')],
      [reactNative, await import('react-native-umber')],
      [vue, await import('vue-umber')],
      [await import('./react-motion-hooks'), await import('react-umber/motion/hooks')],
      [await import('./vue-motion-hooks'), await import('vue-umber/motion/hooks')],
      [
        await import('./react-native-motion-hooks'),
        await import('react-native-umber/motion/hooks'),
      ],
      [
        await import('./react-hybrid-motion-hooks'),
        await import('react-hybrid-umber/motion/hooks'),
      ],
      [await import('./react-motion'), await import('react-umber/motion')],
      [await import('./react-rtl'), await import('react-umber/rtl')],
      [await import('./react-is-prop-valid'), await import('react-umber/is-prop-valid')],
      [await import('./react-testing'), await import('react-umber/testing')],
      [await import('./vue-motion'), await import('vue-umber/motion')],
      [await import('./vue-rtl'), await import('vue-umber/rtl')],
      [await import('./vue-is-prop-valid'), await import('vue-umber/is-prop-valid')],
      [await import('./vue-testing'), await import('vue-umber/testing')],
      [await import('./react-native-animated'), await import('react-native-umber/animated')],
      [await import('./react-native-motion'), await import('react-native-umber/motion')],
      [await import('./react-native-rtl'), await import('react-native-umber/rtl')],
      [
        await import('./react-native-is-prop-valid'),
        await import('react-native-umber/is-prop-valid'),
      ],
      [await import('./react-native-testing'), await import('react-native-umber/testing')],
      [await import('./react-hybrid-motion'), await import('react-hybrid-umber/motion')],
      [await import('./react-hybrid-rtl'), await import('react-hybrid-umber/rtl')],
      [
        await import('./react-hybrid-is-prop-valid'),
        await import('react-hybrid-umber/is-prop-valid'),
      ],
      [await import('./react-hybrid-testing'), await import('react-hybrid-umber/testing')],
    ]
    for (const [own, source] of pairs) {
      expect(Object.keys(own).sort()).toEqual(Object.keys(source).sort())
      for (const [name, value] of Object.entries(source)) {
        expect((own as Record<string, unknown>)[name]).toBe(value)
      }
    }
  })

  it('has paths under a platform only, each with a file, and no regular dependency', () => {
    for (const subpath of Object.keys(manifest.exports)) {
      expect(subpath).toMatch(/^\.\/(react|vue|react-native|react-hybrid)(\/|$)/)
    }
    for (const target of Object.values(manifest.exports).flatMap(collectTargets)) {
      // A pattern names a folder of files.
      expect(
        existsSync(fileURLToPath(new URL(`../${target.replace('/*.ts', '')}`, import.meta.url)))
      ).toBe(true)
    }
    expect(manifest.dependencies).toBeUndefined()
    expect(manifest.exports['./react']).toEqual({
      'react-server': './src/react.server.ts',
      default: './src/react.ts',
    })
    // One file: the conditions of `react-hybrid-umber` pick the build and the declarations.
    expect(manifest.exports['./react-hybrid']).toBe('./src/react-hybrid.ts')
  })
})
