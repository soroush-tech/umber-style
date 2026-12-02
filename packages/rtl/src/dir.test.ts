import { markValue } from '@umber-style/core'
import { dir } from './dir'

describe('dir', () => {
  it('marks the value of each direction, as the core carries a marked value to the plugins', () => {
    expect(dir({ ltr: 2, rtl: 4 })).toEqual(markValue('dir', { ltr: 2, rtl: 4 }))
    expect(dir({ rtl: 'auto' })).toEqual(markValue('dir', { rtl: 'auto' }))
    expect(dir({ ltr: 'left', rtl: undefined })).toEqual(markValue('dir', { ltr: 'left' }))
  })

  it('is typed as the values it is given', () => {
    const margin: number = dir({ ltr: 2, rtl: 4 })
    const align: 'left' | 'right' = dir<'left' | 'right'>({ ltr: 'left', rtl: 'right' })
    expect([typeof margin, typeof align]).toEqual(['object', 'object'])
  })
})
