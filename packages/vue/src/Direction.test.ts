import { createApp, h } from 'vue'
import { expectTypeOf } from 'vitest'
import { configure, Direction, type DirectionProps, getEngine } from './index'
import { resetForTests } from './testing'

afterEach(() => {
  resetForTests()
  document.body.innerHTML = ''
})

describe('DirectionProps of Vue', () => {
  it('is exported from the entry: a direction that is ltr or rtl, which Direction takes as props', () => {
    expectTypeOf<DirectionProps>().toEqualTypeOf<{ readonly dir: 'ltr' | 'rtl' }>()
    expectTypeOf<DirectionProps['dir']>().toEqualTypeOf<'ltr' | 'rtl'>()
    expectTypeOf<InstanceType<typeof Direction>['$props']>().toMatchTypeOf<DirectionProps>()
    const props: DirectionProps = { dir: 'rtl' }
    expect(props.dir).toBe('rtl')
  })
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
