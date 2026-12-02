import { resetForTests } from '../testing'
import { configure, Direction } from '../index.server'
import { findAll, resolveTree } from '../vitest.resolveTree'

afterEach(() => resetForTests())

describe('Direction of the server build', () => {
  it('renders the wrapper with dir and the style of its class, with no hook and no context', async () => {
    configure({ prefix: 'rdv' })
    const tree = await resolveTree(
      <Direction dir="rtl">
        <i>x</i>
      </Direction>
    )
    const [wrapper] = findAll(tree, 'div')
    expect(wrapper.props.dir).toBe('rtl')
    expect(wrapper.props.className).toMatch(/^rdv-direction-root-\w+$/)
    expect(wrapper.props.style).toBeUndefined()
    const text = findAll(tree, 'style')
      .map((element) => element.children.join(''))
      .join('')
    expect(text).toContain('{display:contents;}')
  })
})
