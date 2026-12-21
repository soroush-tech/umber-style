import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { stripDevDependencies } from './packed-manifest.mjs'

describe('stripDevDependencies', () => {
  it('drops devDependencies and keeps every other field in its place', () => {
    const text = `${JSON.stringify(
      {
        name: 'a',
        dependencies: { b: '1' },
        devDependencies: { '@umber-style/eslint-config': 'workspace:*' },
        scripts: { build: 'x' },
      },
      null,
      2
    )}\n`
    assert.equal(
      stripDevDependencies(text),
      `${JSON.stringify({ name: 'a', dependencies: { b: '1' }, scripts: { build: 'x' } }, null, 2)}\n`
    )
  })

  it('leaves a manifest with no devDependencies as it is', () => {
    const text = `${JSON.stringify({ name: 'a' }, null, 2)}\n`
    assert.equal(stripDevDependencies(text), text)
  })
})
