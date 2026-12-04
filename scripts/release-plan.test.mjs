import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  checkGivenVersion,
  findRunVersion,
  formatPlan,
  readPrereleaseNumbers,
  splitCoreFirst,
} from './release-plan.mjs'

describe('readPrereleaseNumbers', () => {
  it('reads the N of the target and channel only, and skips a suffix that is not a number', () => {
    const versions = [
      '0.11.2-alpha.0',
      '0.11.2-alpha.1',
      '0.11.2-rc.4',
      '0.11.1-alpha.7',
      '0.11.2-alpha.x',
      '0.11.2',
    ]
    assert.deepEqual(readPrereleaseNumbers(versions, '0.11.2', 'alpha'), [0, 1])
  })
})

describe('findRunVersion', () => {
  it('gives the target itself on stable', () => {
    assert.equal(findRunVersion([['0.11.2-alpha.3']], '0.11.2', 'stable'), '0.11.2')
  })

  it('gives one N for the family: one above the highest of any package', () => {
    const lists = [['0.11.2-alpha.0', '0.11.2-alpha.1'], ['0.11.2-alpha.0'], []]
    assert.equal(findRunVersion(lists, '0.11.2', 'alpha'), '0.11.2-alpha.2')
  })

  it('starts at 0 when no package has a prerelease of the target on the channel', () => {
    const lists = [['0.11.1', '0.11.2-alpha.4'], []]
    assert.equal(findRunVersion(lists, '0.11.2', 'rc'), '0.11.2-rc.0')
  })
})

describe('checkGivenVersion', () => {
  it('takes the target on stable and a numbered prerelease of the channel', () => {
    assert.equal(checkGivenVersion('0.11.2', '0.11.2', 'stable'), undefined)
    assert.equal(checkGivenVersion('0.11.2-alpha.0', '0.11.2', 'alpha'), undefined)
    assert.equal(checkGivenVersion('0.11.2-rc.12', '0.11.2', 'rc'), undefined)
  })

  it('refuses another version on stable', () => {
    assert.equal(
      checkGivenVersion('0.11.2-rc.1', '0.11.2', 'stable'),
      '0.11.2-rc.1 is not a version of 0.11.2 on stable (expected 0.11.2)'
    )
  })

  it('refuses another target, another channel, and an N that is not a plain number', () => {
    for (const version of ['0.11.3-alpha.1', '0.11.2-rc.1', '0.11.2-alpha.01', '0.11.2-alpha.']) {
      assert.equal(
        checkGivenVersion(version, '0.11.2', 'alpha'),
        `${version} is not a version of 0.11.2 on alpha (expected 0.11.2-alpha.N)`
      )
    }
  })
})

describe('splitCoreFirst', () => {
  const dirs = ['core', 'cache', 'react']

  it('puts the core first on stable, the rest after it in their order', () => {
    assert.deepEqual(splitCoreFirst(dirs, 'core', 'stable'), {
      first: ['core'],
      rest: ['cache', 'react'],
    })
  })

  it('has nothing first on stable when the core is not in the run', () => {
    assert.deepEqual(splitCoreFirst(['react'], 'core', 'stable'), { first: [], rest: ['react'] })
  })

  it('publishes every package at once on alpha and rc', () => {
    assert.deepEqual(splitCoreFirst(dirs, 'core', 'alpha'), { first: [], rest: dirs })
  })
})

describe('formatPlan', () => {
  it('writes one line per output, the lists as JSON', () => {
    const plan = { version: '0.11.2', packages: ['core', 'css'], first: ['core'], rest: ['css'] }
    assert.equal(
      formatPlan(plan),
      'version=0.11.2\npackages=["core","css"]\nfirst=["core"]\nrest=["css"]'
    )
  })

  it('writes empty lists for an empty run', () => {
    assert.equal(
      formatPlan({ version: '', packages: [], first: [], rest: [] }),
      'version=\npackages=[]\nfirst=[]\nrest=[]'
    )
  })
})
