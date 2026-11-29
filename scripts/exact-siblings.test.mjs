import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pinWorkspaceSiblings } from './exact-siblings.mjs'

describe('pinWorkspaceSiblings', () => {
  it('pins workspace:^ and workspace:~ in every published field, and names each sibling once', () => {
    const pkg = {
      dependencies: {
        '@umber-style/core': 'workspace:^',
        '@umber-style/is-prop-valid': 'workspace:~',
      },
      peerDependencies: { '@umber-style/core': 'workspace:^' },
      optionalDependencies: { '@umber-style/vue': 'workspace:^' },
    }
    assert.deepEqual(pinWorkspaceSiblings(pkg), [
      '@umber-style/core',
      '@umber-style/is-prop-valid',
      '@umber-style/vue',
    ])
    assert.deepEqual(pkg, {
      dependencies: {
        '@umber-style/core': 'workspace:*',
        '@umber-style/is-prop-valid': 'workspace:*',
      },
      peerDependencies: { '@umber-style/core': 'workspace:*' },
      optionalDependencies: { '@umber-style/vue': 'workspace:*' },
    })
  })

  it('leaves workspace:*, a registry range and the devDependencies', () => {
    const pkg = {
      dependencies: { '@umber-style/core': 'workspace:*', csstype: '^3.1.3' },
      peerDependencies: { react: '^19.0.0' },
      devDependencies: { '@umber-style/cache': 'workspace:^' },
    }
    const before = structuredClone(pkg)
    assert.deepEqual(pinWorkspaceSiblings(pkg), [])
    assert.deepEqual(pkg, before)
  })

  it('pins nothing in a package with no dependency field', () => {
    const pkg = { name: '@umber-style/core', version: '0.9.1-alpha.1' }
    assert.deepEqual(pinWorkspaceSiblings(pkg), [])
    assert.deepEqual(pkg, { name: '@umber-style/core', version: '0.9.1-alpha.1' })
  })
})
