// readme start
import { configure, Direction, styled } from '@umber-style/react'
import { dir, rtl } from '@umber-style/rtl'
import { renderToString } from 'react-dom/server'

configure({ prefix: 'app', plugins: [rtl()] })

const Item = styled('li', { name: 'Item' })({
  marginLeft: 8,
  textAlign: 'left',
  color: 'teal',
  marginTop: dir({ ltr: 2, rtl: 4 }),
})

function List() {
  return (
    <ul>
      <Item>One</Item>
      <Direction dir="ltr">
        <Item>Two</Item>
      </Direction>
    </ul>
  )
}

// Both items have one class, which holds both directions.
const html = renderToString(<List />)
const expectedClass = 'app-item-root-kbbqj1'
// readme end

import { getEngine } from '@umber-style/react'

// The set-up of the test resets the configuration before each test: read what the example made now.
const rules = getEngine().cache.getRules(expectedClass).join('')

it('gives both items the one class that holds both directions', () => {
  expect(html.split(expectedClass).length - 1).toBe(2)
  expect(rules).toContain(':where(:dir(rtl)){margin-right:8px;text-align:right;margin-top:4px;}')
})
