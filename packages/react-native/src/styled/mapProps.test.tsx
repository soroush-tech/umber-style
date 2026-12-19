import { render } from '@testing-library/react'
import { createElement } from 'react'
import { createStyle } from '../style'

const theme = { palette: { primary: '#1b5fd1' } }

type Props = Record<string, unknown>

/** A stand-in for a native component: it records the props it gets. */
function createStandIn() {
  const calls: Props[] = []
  const View = (props: Props) => {
    calls.push(props)
    return createElement('view')
  }
  return { View, calls }
}

describe('the mapProps option of styled', () => {
  it('gives the mapped props to the function styles, the style and the element', () => {
    const { View, calls } = createStandIn()
    const { styled } = createStyle(theme)
    const Box = styled(View, {
      mapProps: ({ tone, ...props }: Props) => ({
        ...props,
        hue: tone === 'warm' ? 'red' : 'blue',
        style: { margin: 3 },
        testID: 'mapped',
      }),
    })<Props>(({ hue }) => ({ color: hue as string }))
    render(<Box tone="warm" />)
    const [received] = calls
    expect(received.testID).toBe('mapped')
    expect(received.hue).toBe('red')
    expect(received.tone).toBeUndefined()
    expect(JSON.stringify(received.style)).toContain('red')
    expect(JSON.stringify(received.style)).toContain('"margin":3')
  })

  it('reads `as` from the mapped props', () => {
    const first = createStandIn()
    const second = createStandIn()
    const { styled } = createStyle(theme)
    const Box = styled(first.View, {
      shouldForwardProp: (prop) => prop !== 'as',
      mapProps: (props: Props) => ({ ...props, as: second.View }),
    })()
    render(<Box />)
    expect(first.calls).toHaveLength(0)
    expect(second.calls).toHaveLength(1)
  })

  it('returns the component as it was with no mapProps: no wrapper, and no call', () => {
    const { View } = createStandIn()
    const { styled } = createStyle(theme)
    const Plain = styled(View)({ margin: 1 })
    const Mapped = styled(View, { mapProps: (props: Props) => props })({ margin: 1 })
    expect(Plain.name).toBe('StaticStyled')
    expect(Mapped.name).not.toBe('StaticStyled')
  })

  it('runs the outer mapProps first, then the inner one, of a component over a styled component', () => {
    const { View, calls } = createStandIn()
    const { styled } = createStyle(theme)
    const order: string[] = []
    const Inner = styled(View, {
      mapProps: (props: Props) => {
        order.push('inner')
        return { ...props, 'data-result': `${props.tone}!` }
      },
    })()
    const Outer = styled(Inner, {
      mapProps: ({ label, ...props }: Props) => {
        order.push('outer')
        return { ...props, tone: label }
      },
    })()
    render(<Outer label="warm" />)
    expect(calls[0]['data-result']).toBe('warm!')
    expect(order).toEqual(['outer', 'inner'])
  })
})
