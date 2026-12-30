import { render } from '@testing-library/react'
import { createElement } from 'react'
import { createStyle as createWebStyle } from './index'
import { createStyle as createNativeStyle } from '@umber-style/react-native'

const theme = { palette: { primary: '#0000ff' } }

type Props = Record<string, unknown>

/** A component of the app, which both platforms render as it is: it records the props it gets. */
function createOwn() {
  const calls: Props[] = []
  const Own = (props: Props) => {
    calls.push(props)
    return createElement('div')
  }
  return { Own, calls }
}

/** The one source: a component of the app styled with and without a filter, given `as` another component. */
function createComponents(binding: ReturnType<typeof createWebStyle<typeof theme>>) {
  const { Own, calls } = createOwn()
  const { Own: Other, calls: otherCalls } = createOwn()
  const Plain = binding.styled(Own as never)()
  const Replaced = binding.styled(Own as never, {
    shouldForwardProp: (prop: string) => prop !== 'as',
  })()
  return { Plain, Replaced, Other, calls, otherCalls }
}

describe.each([
  ['the web', createWebStyle(theme)],
  [
    'React Native',
    createNativeStyle(theme) as unknown as ReturnType<typeof createWebStyle<typeof theme>>,
  ],
])('as in one source on %s', (_name, binding) => {
  it('is forwarded to a component of the app that has no filter', () => {
    const { Plain, Other, calls, otherCalls } = createComponents(binding)
    render(<Plain as={Other as never} />)
    expect(otherCalls).toHaveLength(0)
    expect(calls[0].as).toBe(Other)
  })

  it('replaces the component when its filter rejects as', () => {
    const { Replaced, Other, calls, otherCalls } = createComponents(binding)
    render(<Replaced as={Other as never} />)
    expect(calls).toHaveLength(0)
    expect(otherCalls).toHaveLength(1)
    expect(otherCalls[0]).not.toHaveProperty('as')
  })
})
