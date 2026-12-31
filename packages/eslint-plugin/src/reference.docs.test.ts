// The TypeScript examples of the reference pages (`*.docs.md`), one region each. The examples of the rules
// are in linting.docs.test.ts.
import plugin, { createPlugin, createRule, isUmberSource } from './index'

describe('the examples of the reference pages', () => {
  it('plugin', () => {
    // ex plugin
    // eslint.config.js
    const config = [plugin.configs.recommended]
    // A library that re-exports UmberStyle: the same rules under its own name.
    const acme = createPlugin({ name: 'acme', sources: ['@acme/**'] })
    // end

    expect(config[0]?.name).toBe('umber-style/recommended')
    expect(acme.configs.strict.name).toBe('acme/strict')
  })

  it('helpers', () => {
    // ex helpers
    const rule = createRule({ name: 'no-debugger', meta: { type: 'problem' }, create: () => ({}) })
    const isListed = isUmberSource('@acme/react', ['@acme/**'])
    // end

    expect(isListed).toBe(true)
    expect(rule.meta?.docs?.url).toMatch(/#no-debugger$/)
  })
})
