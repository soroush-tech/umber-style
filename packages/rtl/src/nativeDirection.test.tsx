// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { useContext } from 'react'
import { DirectionContext } from '@umber-style/react-native'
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

  it('provides the context of the binding, which a Direction inside sets again, and which switches', () => {
    const seen: string[] = []
    const Probe = () => {
      seen.push(useContext(DirectionContext))
      return null
    }
    const tree = (outer: 'ltr' | 'rtl') => (
      <>
        <Probe />
        <Direction dir={outer}>
          <Probe />
          <Direction dir="ltr">
            <Probe />
          </Direction>
        </Direction>
      </>
    )
    const { rerender } = render(tree('rtl'))
    expect(seen).toEqual(['ltr', 'rtl', 'ltr'])
    seen.length = 0
    rerender(tree('ltr'))
    expect(seen).toEqual(['ltr', 'ltr', 'ltr'])
  })
})
