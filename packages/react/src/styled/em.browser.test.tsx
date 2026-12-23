import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
// The inputs and the numbers, shared with the React Native test of the same style (`styled/em.test.tsx`).
import acceptance from '../../../react-native/src/styled/em.acceptance.json'
import { createStyle } from '../style/createStyle'
import { em } from '../index'

describe('a shared style written with em(), in a real browser', () => {
  it('computes to the pixels that React Native gets in points, at the same font size', () => {
    const { fontSize, ems, points } = acceptance
    const { styled } = createStyle({}, { prefix: 'em' })
    const Shared = styled('div')({
      fontSize,
      letterSpacing: em(ems.letterSpacing),
      padding: em(ems.padding),
      marginTop: `${ems.marginTop}em`,
    })
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    flushSync(() => root.render(<Shared>text</Shared>))
    const computed = getComputedStyle(container.firstElementChild as HTMLElement)

    expect(computed.fontSize).toBe(`${fontSize}px`)
    expect(computed.letterSpacing).toBe(`${points.letterSpacing}px`)
    expect(computed.paddingTop).toBe(`${points.padding}px`)
    expect(computed.paddingLeft).toBe(`${points.padding}px`)
    expect(computed.marginTop).toBe(`${points.marginTop}px`)

    flushSync(() => root.unmount())
    container.remove()
  })
})
