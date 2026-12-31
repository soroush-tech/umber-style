import { normalizeCode, readBlocks } from './examples'

describe('readBlocks', () => {
  it('reads each fenced block, and which one is a live demo', () => {
    const page = ['text', '```ts', 'a()', '```', '```tsx live', '<A />', '```'].join('\n')
    expect(readBlocks(page)).toEqual([
      { language: 'ts', isLive: false, code: 'a()\n' },
      { language: 'tsx', isLive: true, code: '<A />\n' },
    ])
  })
})

describe('normalizeCode', () => {
  it('drops region markers, white space and the comma a wrapped line adds', () => {
    const test = ['  // region: a', '  f(', '    1,', '  )', '  // endregion: a'].join('\n')
    expect(normalizeCode(test)).toBe(normalizeCode('f(1)'))
    expect(normalizeCode('// readme start\nx\n// readme end')).toBe('x')
  })
})
