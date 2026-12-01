// @vitest-environment jsdom
import { createApp, h } from 'vue'
import { configure, getEngine } from '@umber-style/vue'
import { resetForTests } from '@umber-style/vue/testing'
import { Direction } from './vue'

afterEach(() => {
  resetForTests()
  document.body.innerHTML = ''
})

describe('Direction of Vue', () => {
  it('renders a wrapper with dir whose engine class has display: contents, and no style attribute', () => {
    configure({ prefix: 'vd' })
    const container = document.createElement('div')
    document.body.appendChild(container)
    createApp({ render: () => h(Direction, { dir: 'rtl' }, () => [h('p', 'x')]) }).mount(container)
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.tagName).toBe('DIV')
    expect(wrapper.getAttribute('dir')).toBe('rtl')
    expect(wrapper.hasAttribute('style')).toBe(false)
    expect(wrapper.className).toMatch(/^vd-direction-root-\w+$/)
    expect(wrapper.innerHTML).toBe('<p>x</p>')
    expect(getEngine().cache.getRules(wrapper.className)).toEqual([
      `@layer vd-components{.${wrapper.className}{display:contents;}}`,
    ])
  })
})
