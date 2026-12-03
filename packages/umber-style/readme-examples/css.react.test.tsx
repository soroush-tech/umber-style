// readme start
import { css } from '@umber-style/css'
import { renderToString } from 'react-dom/server'

const card = css({ padding: 8, '&:hover': { opacity: 0.9 } })

function Card({ children }: { children: string }) {
  return <section className={card}>{children}</section>
}

const html = renderToString(<Card>Hello</Card>)
// readme end

it('puts the class name on the element', () => {
  expect(html).toBe(`<section class="${card}">Hello</section>`)
})
