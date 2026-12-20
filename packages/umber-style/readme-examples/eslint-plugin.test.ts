// @vitest-environment node
// readme:eslint start
// eslint.config.js
import umberStyle from '@umber-style/eslint-plugin'

export default [umberStyle.configs.recommended]
// readme:eslint end

// readme:oxlint start
// .oxlintrc.json
const oxlintrc = {
  extends: ['./node_modules/@umber-style/eslint-plugin/dist/oxlint.json'],
}
// readme:oxlint end

import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

it('has the recommended config of the plugin as a flat config under umber-style', () => {
  const [config] = [umberStyle.configs.recommended]
  expect(config?.plugins).toEqual({ 'umber-style': umberStyle })
})

it('names the preset where the package puts it once built (dist, as publishConfig maps it)', () => {
  const [path] = oxlintrc.extends
  expect(path).toBe('./node_modules/@umber-style/eslint-plugin/dist/oxlint.json')
  expect(
    existsSync(fileURLToPath(new URL('../../eslint-plugin/oxlint.json', import.meta.url)))
  ).toBe(true)
})
