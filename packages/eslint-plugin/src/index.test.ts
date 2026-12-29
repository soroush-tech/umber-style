import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import plugin, { createRule, isUmberSource, plugin as namedPlugin } from './index'
import pkg from '../package.json'

const preset = JSON.parse(
  readFileSync(fileURLToPath(new URL('../oxlint.json', import.meta.url)), 'utf8')
) as { jsPlugins: { name: string; specifier: string }[]; rules: Record<string, string> }

describe('the plugin', () => {
  it('is the default export and the named one', () => {
    expect(namedPlugin).toBe(plugin)
  })

  it('names itself as the package, at its version', () => {
    expect(plugin.meta).toEqual({ name: pkg.name, version: pkg.version })
  })

  it('exports the helpers the rules are written with', () => {
    expect(typeof createRule).toBe('function')
    expect(isUmberSource('umber-style/react')).toBe(true)
  })

  it('has every rule under its own name, as a rule module', () => {
    for (const rule of Object.values(plugin.rules)) {
      expect(typeof rule.create).toBe('function')
    }
  })
})

describe('the configs', () => {
  it.each(['recommended', 'strict'] as const)(
    '%s is a flat config with the plugin under umber-style',
    (name) => {
      const config = plugin.configs[name]
      expect(config.name).toBe(`umber-style/${name}`)
      expect(config.plugins).toEqual({ 'umber-style': plugin })
    }
  )

  it.each(['recommended', 'strict'] as const)('%s turns on only rules the plugin has', (name) => {
    for (const key of Object.keys(plugin.configs[name].rules ?? {})) {
      expect(key.startsWith('umber-style/')).toBe(true)
      expect(plugin.rules).toHaveProperty(key.slice('umber-style/'.length))
    }
  })

  it('has prefer-style-value in strict only', () => {
    const { recommended, strict } = plugin.configs
    expect(recommended.rules).not.toHaveProperty('umber-style/prefer-style-value')
    expect(strict.rules).toHaveProperty('umber-style/prefer-style-value', 'error')
  })

  it('has no-token-arithmetic in recommended, and no-inline-style in strict only', () => {
    const { recommended, strict } = plugin.configs
    expect(recommended.rules).toHaveProperty('umber-style/no-token-arithmetic', 'error')
    expect(recommended.rules).not.toHaveProperty('umber-style/no-inline-style')
    expect(strict.rules).toHaveProperty('umber-style/no-inline-style', 'error')
  })

  it('has no-deprecated-imports in recommended', () => {
    expect(plugin.configs.recommended.rules).toHaveProperty(
      'umber-style/no-deprecated-imports',
      'error'
    )
  })

  it('has hybrid-transform in recommended', () => {
    expect(plugin.configs.recommended.rules).toHaveProperty('umber-style/hybrid-transform', 'error')
  })

  it('has no-em-in-native-sheet in recommended', () => {
    expect(plugin.configs.recommended.rules).toHaveProperty(
      'umber-style/no-em-in-native-sheet',
      'error'
    )
  })

  it('has configure-in-own-file in recommended', () => {
    expect(plugin.configs.recommended.rules).toHaveProperty(
      'umber-style/configure-in-own-file',
      'error'
    )
  })

  it('has every rule of recommended in strict', () => {
    const { recommended, strict } = plugin.configs
    expect(strict.rules).toMatchObject(recommended.rules ?? {})
  })
})

describe('the oxlint preset', () => {
  it('loads the plugin by its package name, under the name of the configs', () => {
    expect(preset.jsPlugins).toEqual([
      { name: Object.keys(plugin.configs.recommended.plugins ?? {})[0], specifier: pkg.name },
    ])
  })

  it('has the rules of the recommended config, so the two cannot drift', () => {
    expect(preset.rules).toEqual(plugin.configs.recommended.rules)
  })
})
