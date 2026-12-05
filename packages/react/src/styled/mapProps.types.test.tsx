// The types of `mapProps`: an annotated function of any props is accepted, an inherited one compiles, and
// the props of the component stay the declared ones (the result is not checked against them).
// `pnpm typecheck` compiles this file; the run checks that the components work.
import { render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { expectTypeOf } from 'vitest'
import { styled } from '../index'

interface ViewProps {
  slotProps?: { root?: { id?: string } }
  tone?: string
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
    const { container } = render(<View slotProps={{ root: { id: 'root' } }} />)
    expect(container.querySelector('#root')).not.toBeNull()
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
})
