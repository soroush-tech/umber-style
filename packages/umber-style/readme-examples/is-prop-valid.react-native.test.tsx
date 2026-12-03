// readme start
import isPropValid from '@umber-style/is-prop-valid/react-native'
import { createStyle } from '@umber-style/react-native'
import { View } from 'react-native'

const theme = { palette: { primary: '#1b5fd1' } }
const { styled } = createStyle(theme)

// `elevated` shapes the style and stays off the View.
const Card = styled(View, { shouldForwardProp: isPropValid })<{ elevated?: boolean }>(
  ({ elevated }) => ({ padding: 16, elevation: elevated ? 4 : 0 })
)
// readme end

import { render } from '@testing-library/react'

it('keeps the prop that only the style reads off the view', () => {
  expect(isPropValid('testID')).toBe(true)
  expect(isPropValid('elevated')).toBe(false)
  const { container } = render(<Card elevated testID="card" />)
  expect(container.innerHTML).toContain('&quot;padding&quot;:16,&quot;elevation&quot;:4')
  expect(container.innerHTML).not.toContain('elevated')
})
