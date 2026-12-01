// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server'
import { configure } from '@umber-style/react'
import { resetForTests } from '@umber-style/react/testing'
import { Direction } from './react'

afterEach(() => resetForTests())

describe('Direction of React in a server render', () => {
  it('renders the wrapper with dir, and the style element of its class', () => {
    expect(typeof document).toBe('undefined')
    configure({ prefix: 'rds' })
    const html = renderToStaticMarkup(
      <Direction dir="rtl">
        <i>x</i>
      </Direction>
    )
    expect(html).toMatch(/<style data-precedence="rds" data-href="rds-direction-root-\w+">/)
    expect(html).toContain('{display:contents;}')
    expect(html).toMatch(/<div dir="rtl" class="rds-direction-root-\w+"><i>x<\/i><\/div>$/)
  })
})
