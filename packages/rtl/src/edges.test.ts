import { flipEdge } from './edges'

describe('flipEdge', () => {
  it('names the property of the other side', () => {
    expect(flipEdge('margin-left')).toBe('margin-right')
    expect(flipEdge('padding-right')).toBe('padding-left')
    expect(flipEdge('left')).toBe('right')
    expect(flipEdge('border-right-style')).toBe('border-left-style')
    expect(flipEdge('border-bottom-left-radius')).toBe('border-bottom-right-radius')
  })

  it('keeps a name with no part that is a side', () => {
    expect(flipEdge('margin-top')).toBe('margin-top')
    expect(flipEdge('margin-inline-start')).toBe('margin-inline-start')
    expect(flipEdge('border-start-end-radius')).toBe('border-start-end-radius')
    expect(flipEdge('leftover')).toBe('leftover')
  })
})
