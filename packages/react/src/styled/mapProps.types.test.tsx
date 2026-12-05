// The types of `mapProps`: the factory checks that the props of the component fit the parameter of the
// option (in the default and in the strict style types), and a result that is annotated is checked against
// the props it names. `pnpm typecheck` compiles this file in both modes; the run checks that the components work.
import { render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { expectTypeOf } from 'vitest'
import { styled } from '../index'

interface ViewProps {
  slotProps?: { root?: { id?: string } }
  tone?: string
}

// The props of a text component: the colour is a token of the theme, not any string.
interface TextProps {
  color?: 'primary' | 'error'
}

interface ErrorTextProps extends TextProps {
  error?: boolean
}

describe('the types of mapProps', () => {
  it('accepts a function annotated with the props of the component, and keeps the declared props', () => {
    const View = styled('div', {
      name: 'View',
      mapProps: ({ slotProps, ...props }: ViewProps) =>
        slotProps?.root ? { ...props, ...slotProps.root } : props,
    })<ViewProps>()
    expectTypeOf<ComponentProps<typeof View>>().toHaveProperty('slotProps')
    expectTypeOf<ComponentProps<typeof View>>().toHaveProperty('tone')
    expectTypeOf<ComponentProps<typeof View>>().toHaveProperty('onClick')
    expectTypeOf<ComponentProps<typeof View>>().toHaveProperty('id')
    expectTypeOf<ComponentProps<typeof View>['ref']>().toEqualTypeOf<ComponentProps<'div'>['ref']>()
    const { container } = render(<View slotProps={{ root: { id: 'root' } }} />)
    expect(container.querySelector('#root')).not.toBeNull()
  })

  it('compiles with no mapProps, and through the tag shorthands', () => {
    const Plain = styled('div')<ViewProps>({ margin: 0 })
    const Tag = styled.div<ViewProps>({ margin: 0 })
    const Template = styled.div`
      margin: 0;
    `
    expectTypeOf<ComponentProps<typeof Plain>>().toHaveProperty('tone')
    expectTypeOf<ComponentProps<typeof Tag>>().toHaveProperty('tone')
    expect(Template).toBeTypeOf('function')
  })

  it('accepts a parameter that is wider than the props of the component', () => {
    const Wide = styled('div', { mapProps: (props: object) => props })<ViewProps>()
    expectTypeOf<ComponentProps<typeof Wide>>().toHaveProperty('slotProps')
    expect(Wide).toBeTypeOf('function')
  })

  it('is an error where the parameter is annotated with props that the component does not have', () => {
    // @ts-expect-error the component takes no `other`, which the parameter requires
    styled('div', { mapProps: (props: { other: number }) => props })<ViewProps>()
    // @ts-expect-error the same through the form that takes a style function
    styled('div', { mapProps: (props: { other: number }) => props })(({ tone }: ViewProps) => ({
      color: tone,
    }))
    // @ts-expect-error the same through a template
    const Template = styled('div', { mapProps: (props: { other: number }) => props })`
      margin: 0;
    `
    expect(Template).toBeDefined()
  })

  it('is an error where the parameter is not annotated', () => {
    // @ts-expect-error the parameter of a destructuring that is not annotated is `unknown`
    const Unannotated = styled('div', {
      mapProps: ({ slotProps, ...props }) => ({ ...props, slotProps }),
    })<ViewProps>()
    expect(Unannotated).toBeTypeOf('function')
  })

  it('checks the result where it is annotated with the props it gives', () => {
    const Right = styled('span', {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        color: error ? 'error' : props.color,
      }),
    })<ErrorTextProps>()
    expect(Right).toBeTypeOf('function')

    const Wrong = styled('span', {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        // @ts-expect-error 'eror' is not a token of the colour
        color: error ? 'eror' : props.color,
      }),
    })<ErrorTextProps>()
    expect(Wrong).toBeTypeOf('function')

    const Digit = styled('div', {
      // @ts-expect-error `tone` is a string, not a number
      mapProps: (props: ViewProps): ViewProps => ({ ...props, tone: 1 }),
    })<ViewProps>()
    expect(Digit).toBeTypeOf('function')
  })

  it('checks a prop that is received under another name and passed on', () => {
    interface ToneProps {
      tone?: 'primary' | 'error'
    }
    const Named = styled('span', {
      mapProps: ({ tone, ...props }: ToneProps): TextProps => ({ ...props, color: tone }),
    })<ToneProps>()
    expect(Named).toBeTypeOf('function')

    const Loose = styled('span', {
      mapProps: ({ tone, ...props }: { tone?: string }): TextProps => ({
        ...props,
        // @ts-expect-error a string is not a token of the colour
        color: tone,
      }),
    })<{ tone?: string }>()
    expect(Loose).toBeTypeOf('function')
  })

  it('keeps inferring the props from an annotated style function', () => {
    const Inferred = styled('div', { mapProps: (props: ViewProps) => props })(
      ({ tone }: { tone?: string }) => ({ color: tone })
    )
    expectTypeOf<ComponentProps<typeof Inferred>>().toHaveProperty('tone')
    expectTypeOf<ComponentProps<typeof Inferred>>().toHaveProperty('onClick')
    expect(Inferred).toBeTypeOf('function')
  })

  it('compiles over a component that has one, and its props are the declared ones', () => {
    const Base = styled('div', { mapProps: (props: ViewProps) => props })<ViewProps>()
    const Wide = styled(Base, {
      mapProps: (props: ViewProps & { label?: string }) => ({ ...props, tone: props.label }),
    })<ViewProps & { label?: string }>()
    expectTypeOf<ComponentProps<typeof Wide>>().toHaveProperty('label')
    const Plain = styled(Base)<ViewProps>()
    expectTypeOf<ComponentProps<typeof Plain>>().toHaveProperty('slotProps')
    const { container } = render(<Wide label="x" />)
    expect(container.firstElementChild).not.toBeNull()
  })

  it('is an error where the outer parameter does not take the props of the outer component', () => {
    const Base = styled('div', { mapProps: (props: ViewProps) => props })<ViewProps>()
    // @ts-expect-error the outer component takes no `other`
    const Outer = styled(Base, { mapProps: (props: { other: number }) => props })<ViewProps>()
    expect(Outer).toBeTypeOf('function')
  })
})
