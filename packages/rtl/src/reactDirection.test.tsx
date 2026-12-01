// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { configure, getEngine } from '@umber-style/react'
import { resetForTests } from '@umber-style/react/testing'
import { Direction } from './react'

afterEach(() => resetForTests())

describe('Direction of React', () => {
  it('renders a wrapper with dir whose engine class has display: contents, and no style attribute', () => {
    configure({ prefix: 'rd' })
    const { container } = render(
      <Direction dir="ltr">
        <p>x</p>
      </Direction>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.tagName).toBe('DIV')
    expect(wrapper.getAttribute('dir')).toBe('ltr')
    expect(wrapper.hasAttribute('style')).toBe(false)
    expect(wrapper.className).toMatch(/^rd-direction-root-\w+$/)
    expect(wrapper.innerHTML).toBe('<p>x</p>')
    expect(getEngine().cache.getRules(wrapper.className)).toEqual([
      `@layer rd-components{.${wrapper.className}{display:contents;}}`,
    ])
  })
})
