import { flipCursor } from './cursor'

describe('flipCursor', () => {
  it('points each east or west cursor the other way', () => {
    expect(flipCursor('e-resize')).toBe('w-resize')
    expect(flipCursor('w-resize')).toBe('e-resize')
    expect(flipCursor('ne-resize')).toBe('nw-resize')
    expect(flipCursor('nw-resize')).toBe('ne-resize')
    expect(flipCursor('se-resize')).toBe('sw-resize')
    expect(flipCursor('sw-resize')).toBe('se-resize')
    expect(flipCursor('nesw-resize')).toBe('nwse-resize')
    expect(flipCursor('nwse-resize')).toBe('nesw-resize')
  })

  it('reads the keyword after the images of the list', () => {
    expect(flipCursor('url(grab.cur) 3 5, e-resize')).toBe('url(grab.cur) 3 5, w-resize')
  })

  it('keeps a cursor with no side', () => {
    for (const value of [
      'pointer',
      'n-resize',
      's-resize',
      'ew-resize',
      'ns-resize',
      'col-resize',
      'toString',
    ]) {
      expect(flipCursor(value)).toBe(value)
    }
  })
})
