import { render } from '@testing-library/react'
import { dir, rtl } from '@umber-style/rtl'
import { Direction } from '@umber-style/rtl/react'
import { configure, getEngine, styled } from '../index'

// The example of docs/right-to-left.md, run as the page shows it, with the default style of the binding.

const Item = styled('li', { name: 'Item' })({
  marginLeft: 8,
  textAlign: 'left',
  color: 'teal',
  marginTop: dir({ ltr: 2, rtl: 4 }),
})

describe('the example of docs/right-to-left.md', () => {
  it('writes both directions in one class, and the wrapper of an area of the other direction', () => {
    // The tests of the binding forget the configuration before each test, so the example configures here.
    configure({ prefix: 'app', plugins: [rtl()] })
    const { container } = render(
      <ul>
        <Item>One</Item>
        <Direction dir="ltr">
          <Item>Two</Item>
        </Direction>
      </ul>
    )
    const [one, two] = container.querySelectorAll('li')
    expect(one.className).toBe(two.className)
    expect(getEngine().cache.getRules(one.className)).toEqual([
      '@layer app-components{.app-item-root-1wrr0da{color:teal;}}',
      '@layer app-components{.app-item-root-1wrr0da:dir(ltr){margin-left:8px;text-align:left;margin-top:2px;}}',
      '@layer app-components{.app-item-root-1wrr0da:dir(rtl){margin-right:8px;text-align:right;margin-top:4px;}}',
      '@layer app-components{@supports not selector(:dir(ltr)){.app-item-root-1wrr0da{margin-left:8px;text-align:left;margin-top:2px;}}}',
    ])
    const wrapper = two.parentElement as HTMLElement
    expect(wrapper.outerHTML).toMatch(/^<div dir="ltr" class="app-direction-root-\w+">/)
  })
})
