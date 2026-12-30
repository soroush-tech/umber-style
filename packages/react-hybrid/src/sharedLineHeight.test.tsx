import { render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { px as pxWeb, rem as remWeb, createStyle as createWebStyle } from './index'
import {
  px as pxNative,
  rem as remNative,
  createStyle as createNativeStyle,
} from '@umber-style/react-native'

type Binding = ReturnType<typeof createWebStyle>
type Host = string | ((props: Record<string, unknown>) => unknown)
type Units = { px: typeof pxWeb; rem: typeof remWeb }

/** The one source: the line heights are written with the unit, with the helpers of the platform it runs on. */
function createText(binding: Binding, Host: Host, { px, rem }: Units) {
  const Points = binding.styled(Host as never)({ lineHeight: px(20) })
  const Relative = binding.styled(Host as never)({ lineHeight: rem(1.25) })
  return function Text() {
    return (
      <>
        <Points>points</Points>
        <Relative>relative</Relative>
      </>
    )
  }
}

describe('a lineHeight written with a unit in one component source', () => {
  it('is a length in the rule of the web', () => {
    const sheet = createMemorySheet()
    const binding = createWebStyle({}, { prefix: 'u', cache: createCache({ prefix: 'u', sheet }) })
    const Text = createText(binding, 'div', { px: pxWeb, rem: remWeb })
    render(<Text />)
    const ruleOf = (text: string) => {
      const { className } = screen.getByText(text)
      return sheet.rules.filter((rule) => rule.includes(`.${className}{`))
    }
    expect(ruleOf('points')).toEqual([expect.stringContaining('line-height:20px;')])
    expect(ruleOf('relative')).toEqual([expect.stringContaining('line-height:1.25rem;')])
  })

  it('is the number of points on React Native, rem times the remBase', () => {
    const calls: Record<string, unknown>[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props)
      return createElement('view')
    }
    const Text = createText(createNativeStyle({}) as unknown as Binding, View, {
      px: pxNative as unknown as Units['px'],
      rem: remNative as unknown as Units['rem'],
    })
    render(<Text />)
    expect(calls.map((call) => call.style)).toEqual([[{ lineHeight: 20 }], [{ lineHeight: 20 }]])
  })
})
