// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { Direction } from './react-native'

describe('Direction of React Native', () => {
  it('renders a View whose style is the direction, around what it holds', () => {
    const { container } = render(
      <Direction dir="rtl">
        <p>x</p>
      </Direction>
    )
    const view = container.firstElementChild as HTMLElement
    expect(view.dataset.style).toBe('{"direction":"rtl"}')
    expect(view.innerHTML).toBe('<p>x</p>')
  })

  it('gives each direction its own style', () => {
    const { container } = render(<Direction dir="ltr" />)
    expect((container.firstElementChild as HTMLElement).dataset.style).toBe('{"direction":"ltr"}')
  })
})
