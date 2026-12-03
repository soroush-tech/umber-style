import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pickPreviousPatch } from './previous-patch.mjs'

const published = [
  '0.9.2',
  '0.9.3',
  '0.10.0-alpha.0',
  '0.10.0',
  '0.10.1',
  '0.10.2-rc.0',
  '0.10.10',
  '0.11.0',
]

describe('pickPreviousPatch', () => {
  it('takes the patch just below', () => {
    assert.equal(pickPreviousPatch('0.10.2', published), '0.10.1')
  })

  it('takes the highest lower patch by number, not by text', () => {
    assert.equal(pickPreviousPatch('0.10.11', published), '0.10.10')
    assert.equal(pickPreviousPatch('0.10.9', published), '0.10.1')
  })

  it('has none for the first version of a minor', () => {
    assert.equal(pickPreviousPatch('0.11.0', published), undefined)
    assert.equal(pickPreviousPatch('0.12.1', published), undefined)
  })

  it('leaves out prereleases and other minors', () => {
    assert.equal(pickPreviousPatch('0.10.1', published), '0.10.0')
    assert.equal(pickPreviousPatch('0.9.3', published), '0.9.2')
  })

  it('reads the patch of a prerelease version', () => {
    assert.equal(pickPreviousPatch('0.10.2-alpha.0', published), '0.10.1')
  })
})
