// readme start
import { css, cx } from '@umber-style/css'

const card = css({ padding: 8, '&:hover': { opacity: 0.9 } }) // a class name, a string
const active = css({ color: 'red' })
const isActive = true
const title = cx(card, isActive && active) // merged, the last winning

document.body.className = title
// readme end

it('makes class names from styles', () => {
  expect(card).toBe('css-18abfvh')
  expect(title).toMatch(/^css-/)
  expect(document.body.className).toBe(title)
})
