import { render } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { rtl } from '@umber-style/rtl'
import { configure as configureWeb, getEngine, styled as styledWeb } from './index'
import { createDefaultStyle, Direction } from '@umber-style/react-native'
import { resetForTests } from './testing'

/** The one object that both configures receive. */
const SHARED = rtl()

afterEach(() => resetForTests())

describe('the one rtl() object of the root of @umber-style/rtl', () => {
  it('is accepted by configure of the web, and writes the web rules', () => {
    configureWeb({ prefix: 'one', plugins: [SHARED] })
    const Web = styledWeb('p', { name: 'Web' })({ marginLeft: 8 })
    const { container } = render(<Web />)
    const className = (container.firstElementChild as HTMLElement).className
    expect(getEngine().cache.getRules(className).join('')).toContain('margin-right:8px')
  })

  it('is accepted by configure of React Native: the very same object', () => {
    const native = createDefaultStyle()
    native.configure({ plugins: [SHARED] })
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view', null, props.children as ReactNode)
    }
    const Box = native.styled(View)({ textAlign: 'left' } as const)
    render(
      <Direction dir="rtl">
        <Box />
      </Direction>
    )
    expect(calls.map((call) => call.style)).toEqual([[{ textAlign: 'right' }]])
  })
})
