import { flipUrls } from './urls'

describe('flipUrls', () => {
  it('writes a side or a direction in the address for the other one', () => {
    expect(flipUrls('url(/icons/chevron-left.svg)')).toBe('url(/icons/chevron-right.svg)')
    expect(flipUrls('url("img/caret_right@2x.png")')).toBe('url("img/caret_left@2x.png")')
    expect(flipUrls("url('flags/ltr.webp')")).toBe("url('flags/rtl.webp')")
    expect(flipUrls('url(rtl/menu.left.gif)')).toBe('url(ltr/menu.right.gif)')
  })

  it('flips each url() of the value and leaves the text around them', () => {
    expect(flipUrls('url(a-left.png) left top, url(b-right.png)')).toBe(
      'url(a-right.png) left top, url(b-left.png)'
    )
  })

  it('reads a closing parenthesis in quotes as part of the address', () => {
    expect(flipUrls('url("x).left.png") no-repeat')).toBe('url("x).right.png") no-repeat')
  })

  it('keeps a word that only holds a side, another case, and a function that is not url()', () => {
    const values = ['url(bright.png)', 'url(Left.png)', 'url(leftover.svg)', 'myurl(left.png)']
    for (const value of [...values, 'left', 'url(left.png', 'none']) {
      expect(flipUrls(value)).toBe(value)
    }
  })
})
