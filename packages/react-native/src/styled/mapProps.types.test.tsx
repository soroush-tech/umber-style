// The types of `mapProps` on React Native: the factory checks that the props of the component fit the
// parameter of the option, and a result that is annotated is checked against the props it names.
// `pnpm typecheck` compiles this file; the run checks that the components work.
import { render } from '@testing-library/react'
import { createElement } from 'react'
import { createStyle } from '../style'

const { styled } = createStyle({ palette: { primary: '#1b5fd1' } })

interface BoxProps {
  slotProps?: { root?: { testID?: string } }
  tone?: string
  testID?: string
}

interface TextProps {
  color?: 'primary' | 'error'
}

interface ErrorTextProps extends TextProps {
  error?: boolean
}

/** A stand-in for a native component: it takes the props above and renders nothing. */
function Box(_props: BoxProps & TextProps) {
  return createElement('view')
}

describe('the types of mapProps on React Native', () => {
  it('accepts a function annotated with the props of the component, and a wider one', () => {
    const Mapped = styled(Box, {
      mapProps: ({ slotProps, ...props }: BoxProps) =>
        slotProps?.root ? { ...props, ...slotProps.root } : props,
    })()
    const Wide = styled(Box, { mapProps: (props: object) => props })<BoxProps>()
    render(<Mapped slotProps={{ root: { testID: 'root' } }} />)
    render(<Wide />)
  })

  it('is an error where the parameter is annotated with props that the component does not have', () => {
    // @ts-expect-error the component takes no `other`, which the parameter requires
    styled(Box, { mapProps: (props: { other: number }) => props })()
  })

  it('is an error where the parameter is not annotated', () => {
    // @ts-expect-error the parameter of a destructuring that is not annotated is `unknown`
    styled(Box, { mapProps: ({ slotProps, ...props }) => ({ ...props, slotProps }) })()
  })

  it('checks the result where it is annotated with the props it gives', () => {
    const Right = styled(Box, {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        color: error ? 'error' : props.color,
      }),
    })<ErrorTextProps>()
    expect(Right).toBeTypeOf('function')

    const Wrong = styled(Box, {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        // @ts-expect-error 'eror' is not a token of the colour
        color: error ? 'eror' : props.color,
      }),
    })<ErrorTextProps>()
    expect(Wrong).toBeTypeOf('function')
  })
})
