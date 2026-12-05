// The types of `mapProps` through the Vue binding: the factory checks that the attributes of the component
// fit the parameter of the option (in the default and in the strict style types), and a result that is
// annotated is checked against the props it names. `pnpm typecheck` compiles this file in both modes; the
// run checks that the components work.
import { createApp, h } from 'vue'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from './createStyle'

interface ViewProps {
  slotProps?: { root?: { id?: string } }
  tone?: string
}

interface TextProps {
  color?: 'primary' | 'error'
}

interface ErrorTextProps extends TextProps {
  error?: boolean
}

function setup() {
  const sheet = createMemorySheet()
  return createStyle(
    { palette: { primary: '#0000ff' } },
    { prefix: 'y', cache: createCache({ prefix: 'y', sheet }) }
  )
}

describe('the types of mapProps through the Vue binding', () => {
  it('accepts a function annotated with the attributes of the component, and a wider one', () => {
    const { styled } = setup()
    const View = styled('div', {
      mapProps: ({ slotProps, ...props }: ViewProps) =>
        slotProps?.root ? { ...props, ...slotProps.root } : props,
    })()
    const Wide = styled('div', { mapProps: (props: object) => props })<ViewProps>()
    const Plain = styled.div({ margin: 0 })
    const element = document.createElement('div')
    createApp(() => [h(View, { slotProps: { root: { id: 'root' } } }), h(Wide), h(Plain)]).mount(
      element
    )
    expect(element.querySelector('#root')).not.toBeNull()
  })

  it('is an error where the parameter is annotated with props that the component does not have', () => {
    const { styled } = setup()
    // @ts-expect-error the component takes no `other`, which the parameter requires
    styled('div', { mapProps: (props: { other: number }) => props })()
    // @ts-expect-error the same through the form that takes a style function
    styled('div', { mapProps: (props: { other: number }) => props })(({ tone }: ViewProps) => ({
      color: tone,
    }))
  })

  it('is an error where the parameter is not annotated', () => {
    const { styled } = setup()
    // @ts-expect-error the parameter of a destructuring that is not annotated is `unknown`
    styled('div', { mapProps: ({ slotProps, ...props }) => ({ ...props, slotProps }) })()
  })

  it('checks the result where it is annotated with the props it gives', () => {
    const { styled } = setup()
    const Right = styled('span', {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        color: error ? 'error' : props.color,
      }),
    })()
    expect(Right).toBeTypeOf('function')

    const Wrong = styled('span', {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        // @ts-expect-error 'eror' is not a token of the colour
        color: error ? 'eror' : props.color,
      }),
    })()
    expect(Wrong).toBeTypeOf('function')
  })
})
