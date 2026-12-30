// @vitest-environment node
// Each file of `react-native-umber` gives the values of the package it re-exports, under the same names, and
// every file that the `exports` map names exists.
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as root from './index'
import * as rootSource from '@umber-style/react-native'
import * as animated from './animated'
import * as animatedSource from '@umber-style/react-native/animated'
import * as motion from './motion'
import * as motionHooks from './motion-hooks'
import * as motionHooksSource from '@umber-style/motion/react-native'
import * as motionSource from '@umber-style/motion'
import * as rtl from './rtl'
import * as rtlSource from '@umber-style/rtl'
import * as isPropValid from './is-prop-valid'
import * as isPropValidSource from '@umber-style/is-prop-valid/react-native'
import * as testing from './testing'
import * as testingSource from '@umber-style/core/testing'

type Target = string | { [condition: string]: Target }

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, Target>
  publishConfig: { exports: Record<string, Target> }
}

const collectTargets = (target: Target): string[] =>
  typeof target === 'string' ? [target] : Object.values(target).flatMap(collectTargets)

describe('react-native-umber', () => {
  it.each<[string, object, object]>([
    ['./index', root, rootSource],
    ['./animated', animated, animatedSource],
    ['./motion', motion, motionSource],
    ['./motion-hooks', motionHooks, motionHooksSource],
    ['./rtl', rtl, rtlSource],
    ['./is-prop-valid', isPropValid, isPropValidSource],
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
})
