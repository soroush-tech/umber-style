import { render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle as createWebStyle } from './index'
import { createStyle as createNativeStyle } from '@umber-style/react-native'

/** The one source of the cases: the styles of a component and the `style` prop, each as written. */
const CASES = [
  {
    name: 'a shorthand in the style prop covers a longhand of the component',
    base: { marginLeft: 8 },
    style: { margin: 0 },
    left: 0,
  },
  {
    name: 'a longhand in the style prop beats a shorthand of the component',
    base: { margin: 0 },
    style: { marginLeft: 8 },
    left: 8,
  },
  {
    name: 'a shorthand after a longhand in one style prop covers it',
    base: {},
    style: [{ marginLeft: 8 }, { margin: 0 }],
    left: 0,
  },
  {
    name: 'a longhand after a shorthand in one style prop beats it',
    base: {},
    style: [{ margin: 0 }, { marginLeft: 8 }],
    left: 8,
  },
  {
    name: 'a longhand and a shorthand written in one object follow the order of the keys',
    base: { marginLeft: 8, margin: 0 },
    style: {},
    left: 0,
  },
  {
    name: 'the same key written again is the last one',
    base: { marginLeft: 8 },
    style: { marginLeft: 2 },
    left: 2,
  },
]

type Case = (typeof CASES)[number]

/** The left margin the browser's cascade settles on, from declarations in the order the rules write them. */
function readWebLeft(declarations: string): number | undefined {
  let left: number | undefined
  for (const declaration of declarations.split(';').filter(Boolean)) {
    const [property, value] = declaration.split(':')
    if (property === 'margin' || property === 'margin-left') left = Number.parseInt(value, 10)
  }
  return left
}

/** The left margin a native view takes from a list: a longhand beats a shorthand, the last of a key wins. */
function readNativeLeft(list: unknown): number | undefined {
  const style = Object.assign({}, ...(list as object[])) as { margin?: number; marginLeft?: number }
  return style.marginLeft ?? style.margin
}

describe('one style precedence on both platforms', () => {
  it.each(CASES)('on the web: $name', ({ base, style, left }: Case) => {
    const sheet = createMemorySheet()
    const { styled } = createWebStyle(
      {},
      { prefix: 'u', cache: createCache({ prefix: 'u', sheet }) }
    )
    const Box = styled('div')(base as never)
    render(createElement(Box as never, { style } as never, 'box'))
    const names = screen.getByText('box').className.split(' ')
    // The classes in the order of the layers: the component's rules, then the override of the style prop.
    const declarations = names
      .flatMap((name) => sheet.rules.filter((rule) => rule.includes(`.${name}{`)))
      .map((rule) =>
        rule.slice(rule.indexOf('{', rule.indexOf('{') + 1) + 1, rule.lastIndexOf('}}'))
      )
      .join('')
    expect(readWebLeft(declarations)).toBe(left)
  })

  it.each(CASES)('on React Native: $name', ({ base, style, left }: Case) => {
    const calls: unknown[] = []
    const View = (props: Record<string, unknown>) => {
      calls.push(props.style)
      return createElement('view')
    }
    const { styled } = createNativeStyle({})
    const Box = styled(View as never)(base as never)
    render(createElement(Box as never, { style } as never))
    expect(readNativeLeft(calls[0])).toBe(left)
  })
})
