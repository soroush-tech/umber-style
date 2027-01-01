// readme start
import { configure, Direction, styled } from '@umber-style/react-native'
import { dir, rtl } from '@umber-style/rtl'
import { View } from 'react-native'

configure({ plugins: [rtl()] })

const Box = styled(View, { name: 'Box' })({
  marginLeft: 4,
  transform: [{ translateX: 8 }],
  marginTop: dir({ ltr: 2, rtl: 4 }),
})

export function Screen() {
  return (
    <Direction dir="rtl">
      <Box />
      <Direction dir="ltr">
        <Box />
      </Direction>
    </Direction>
  )
}

// In the right-to-left area the translation is flipped; marginLeft stays on the left (marginStart follows the direction).
const expected = [
  { marginLeft: 4, transform: [{ translateX: -8 }], marginTop: 4 },
  { marginLeft: 4, transform: [{ translateX: 8 }], marginTop: 2 },
]
// readme end

import { render } from '@testing-library/react'

// The set-up of the test resets the configuration before each test: render the example now.
const { container } = render(<Screen />)
const styles = [...container.querySelectorAll('view[data-style]')]
  .map((element) => JSON.parse(element.getAttribute('data-style') ?? '[]'))
  .filter((style) => Array.isArray(style) && style.length > 0)
  .map(([style]) => style)

it('flips the translation in the right-to-left area only', () => {
  expect(styles).toEqual(expected)
})
