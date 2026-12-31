import { css, type CSSObject } from '@umber-style/css'

const card: CSSObject = { padding: 8 }
const name = css(card)

describe('the example of types.docs.md', () => {
  it('makes a class of a typed style', () => {
    expect(name).toMatch(/^css-/)
  })
})
