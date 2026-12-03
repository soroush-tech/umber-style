import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { findChangedPackageDirs } from './release-notes-check.mjs'

describe('findChangedPackageDirs', () => {
  it('names the package folders that files under them touch', () => {
    const files = ['packages/core/src/a.ts', 'packages/react/package.json', 'docs/a.md', '']
    assert.deepEqual([...findChangedPackageDirs(files)], ['core', 'react'])
  })

  it('does not count the README of a package, alone', () => {
    assert.deepEqual([...findChangedPackageDirs(['packages/core/README.md'])], [])
  })

  it('counts a package whose README changed with something else, and a README deeper down', () => {
    const files = [
      'packages/core/README.md',
      'packages/core/src/a.ts',
      'packages/vue/src/README.md',
    ]
    assert.deepEqual([...findChangedPackageDirs(files)], ['core', 'vue'])
  })
})
