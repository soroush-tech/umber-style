import { swapKeywords } from './keywords'

describe('swapKeywords', () => {
  it('writes each of the two words as the other', () => {
    expect(swapKeywords('left', 'left', 'right')).toBe('right')
    expect(swapKeywords('right', 'left', 'right')).toBe('left')
    expect(swapKeywords('rtl', 'ltr', 'rtl')).toBe('ltr')
    expect(swapKeywords('right !important', 'left', 'right')).toBe('left !important')
  })

  it('keeps every other word, and a word that only holds one of them', () => {
    expect(swapKeywords('start', 'left', 'right')).toBe('start')
    expect(swapKeywords('inline-end', 'left', 'right')).toBe('inline-end')
    expect(swapKeywords('justify-all', 'left', 'right')).toBe('justify-all')
    expect(swapKeywords('lefty', 'left', 'right')).toBe('lefty')
  })
})
