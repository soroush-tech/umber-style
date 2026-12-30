// @vitest-environment node
// Each file of `react-hybrid-umber` gives the values of the package it re-exports, under the same names, and
// every file that the `exports` map names exists.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as root from './index'
import * as rootSource from '@umber-style/react-hybrid'
import * as motion from './motion'
import * as motionHooks from './motion-hooks'
import * as motionHooksSource from '@umber-style/motion/react-hybrid'
import * as motionSource from '@umber-style/motion'
import * as rtl from './rtl'
import * as rtlSource from '@umber-style/rtl'
import * as isPropValid from './is-prop-valid'
import * as isPropValidSource from '@umber-style/is-prop-valid/react'
import * as isPropValidNative from './is-prop-valid.native'
import * as isPropValidNativeSource from '@umber-style/is-prop-valid/react-native'
import * as testing from './testing'
import * as testingSource from '@umber-style/react-hybrid/testing'

type Target = string | { [condition: string]: Target }

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, Target>
  publishConfig: { exports: Record<string, Target> }
}

const collectTargets = (target: Target): string[] =>
  typeof target === 'string' ? [target] : Object.values(target).flatMap(collectTargets)

describe('react-hybrid-umber', () => {
  it.each<[string, object, object]>([
    ['./index', root, rootSource],
    ['./motion', motion, motionSource],
    ['./motion-hooks', motionHooks, motionHooksSource],
    ['./rtl', rtl, rtlSource],
    ['./is-prop-valid', isPropValid, isPropValidSource],
    ['./is-prop-valid.native', isPropValidNative, isPropValidNativeSource],
    ['./testing', testing, testingSource],
  ])('%s re-exports its package', (_file, own, source) => {
    const names = Object.keys(own)
    expect(names.length).toBeGreaterThan(0)
    for (const key of names) {
      expect((own as Record<string, unknown>)[key]).toBe(
        (source as Record<string, unknown>)[key === 'default' ? 'isPropValid' : key]
      )
    }
    for (const key of Object.keys(source)) {
      expect(names).toContain(key)
    }
  })

  it('has a file for every export, and publishes the same subpaths', () => {
    for (const target of Object.values(manifest.exports).flatMap(collectTargets)) {
      expect(
        existsSync(fileURLToPath(new URL(`../${target.replace('/*.ts', '')}`, import.meta.url)))
      ).toBe(true)
    }
    expect(Object.keys(manifest.publishConfig.exports)).toEqual(Object.keys(manifest.exports))
  })

  it('switches the prop filter by export condition', () => {
    expect(manifest.exports['./is-prop-valid']).toEqual({
      'react-native': './src/is-prop-valid.native.ts',
      default: './src/is-prop-valid.ts',
    })
  })
})
