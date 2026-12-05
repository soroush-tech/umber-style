import { render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from '../style/createStyle'

// The examples of "mapProps" in docs/writing-styles.md, with the `styled` of a style over a memory sheet.

const { styled } = createStyle(
  { palette: { primary: '#1b5fd1' } },
  { prefix: 'umber', cache: createCache({ prefix: 'umber', sheet: createMemorySheet() }) }
)

describe('the mapProps example of docs/writing-styles.md', () => {
  it('merges the props of the root slot over the props of the component, and runs the outer one first', () => {
    // region: map-props
    interface ViewProps extends ComponentProps<'div'> {
      slotProps?: { root?: ComponentProps<'div'> }
    }

    // The props of the slot over the props of the component; the class names join.
    function mergeOverrides(slot: ComponentProps<'div'>, props: ComponentProps<'div'>) {
      const className = [props.className, slot.className].filter(Boolean).join(' ')
      return { ...props, ...slot, className: className || undefined }
    }

    const View = styled('div', {
      name: 'View',
      mapProps: ({ slotProps, ...props }: ViewProps) =>
        slotProps?.root ? mergeOverrides(slotProps.root, props) : props,
    })<ViewProps>()

    // The outer mapProps runs first: it gives the `slotProps` that the one of `View` reads.
    const Panel = styled(View, {
      mapProps: ({ id, ...props }: ViewProps) => ({
        ...props,
        slotProps: { root: { id: `panel-${id}`, className: 'panel' } },
      }),
    })<ViewProps>()
    // endregion: map-props

    const { container } = render(
      <>
        <View slotProps={{ root: { id: 'a', className: 'slot' } }} className="own" />
        <Panel id="b" />
      </>
    )
    const [view, panel] = Array.from(container.children)
    expect([view.id, view.className]).toEqual(['a', expect.stringMatching(/own slot$/)])
    expect([panel.id, panel.className]).toEqual(['panel-b', expect.stringMatching(/panel$/)])
  })

  it('checks the parameter against the props of the component, and the result where it is annotated', () => {
    // region: map-props-types
    interface TextProps {
      color?: 'primary' | 'error'
    }
    interface ErrorTextProps extends TextProps {
      error?: boolean
    }

    // The parameter has the props of the component, the result the props it gives: a wrong token is caught.
    const ErrorText = styled('span', {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        color: error ? 'error' : props.color,
      }),
    })<ErrorTextProps>()

    const Misspelt = styled('span', {
      mapProps: ({ error, ...props }: ErrorTextProps): TextProps => ({
        ...props,
        // @ts-expect-error 'eror' is not a token of the colour
        color: error ? 'eror' : props.color,
      }),
    })<ErrorTextProps>()

    // @ts-expect-error the parameter requires `other`, which the component does not take
    styled('span', { mapProps: (props: { other: number }) => props })<ErrorTextProps>()

    // @ts-expect-error the parameter is not annotated
    styled('span', { mapProps: ({ error, ...props }) => ({ ...props, error }) })<ErrorTextProps>()
    // endregion: map-props-types

    const { container } = render(<ErrorText error />)
    expect(container.firstElementChild?.getAttribute('color')).toBe('error')
    expect(Misspelt).toBeTypeOf('function')
  })
})
