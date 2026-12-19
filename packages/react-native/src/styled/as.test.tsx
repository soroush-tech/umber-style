import { render } from '@testing-library/react'
import { createElement } from 'react'
import { Text, View } from 'react-native'
import { createStyle } from '../style'
import { flattenStyled, registerStyled } from './flatStyled'

const theme = { palette: { primary: '#1b5fd1' } }

type Props = Record<string, unknown>

/** A stand-in for a component of the app (not a built-in one): it records the props it gets. */
function createOwn(name: string) {
  const calls: Props[] = []
  const Own = (props: Props) => {
    calls.push(props)
    return createElement('view')
  }
  Own.displayName = name
  return { Own, calls }
}

describe('as on React Native', () => {
  it('replaces a built-in component of the platform', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const Box = styled(View)({ margin: 1 })
    const { container } = render(<Box as={Own} id="a" />)
    expect(calls).toEqual([{ id: 'a', style: [{ margin: 1 }] }])
    expect(container.innerHTML).toBe('<view></view>')
    const Label = styled(Text)({ margin: 2 })
    render(<Label as={Own} />)
    expect(calls[1]).toEqual({ style: [{ margin: 2 }] })
  })

  it('is forwarded to a component of the app that has no filter', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const { Own: Other, calls: otherCalls } = createOwn('Other')
    const Box = styled(Own)({ margin: 1 })
    render(<Box as={Other} />)
    expect(otherCalls).toHaveLength(0)
    expect(calls[0].as).toBe(Other)
  })

  it('is decided by the filter: replaced when it rejects as, forwarded when it keeps it', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const { Own: Other, calls: otherCalls } = createOwn('Other')
    const Replaced = styled(Own, { shouldForwardProp: (prop) => prop !== 'as' })()
    render(<Replaced as={Other} />)
    expect(calls).toHaveLength(0)
    expect(otherCalls).toHaveLength(1)
    expect(otherCalls[0]).not.toHaveProperty('as')
    const Kept = styled(Own, { shouldForwardProp: () => true })()
    render(<Kept as={Other} />)
    expect(calls[0].as).toBe(Other)
    expect(otherCalls).toHaveLength(1)
  })

  it('renders the base when as is not given, or is empty', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const Box = styled(View)()
    const Mine = styled(Own, { shouldForwardProp: (prop) => prop !== 'as' })()
    const { container } = render(<Box as={null as never} />)
    expect(container.innerHTML).toContain('view')
    render(<Mine as={undefined} />)
    expect(calls).toHaveLength(1)
  })

  it('throws a TypeError for a tag name where as replaces, naming the component and the tag', () => {
    const { styled } = createStyle(theme)
    const Box = styled(View, { name: 'Box' })()
    expect(() => render(<Box as={'section' as never} />)).toThrow(
      new TypeError('Box: "as" needs a component on React Native, not the tag "section".')
    )
    const nameless = [() => null][0]
    const Anonymous = styled(nameless, { shouldForwardProp: (prop) => prop !== 'as' })()
    expect(() => render(<Anonymous as={'section' as never} />)).toThrow(
      'styled(): "as" needs a component on React Native, not the tag "section".'
    )
  })

  it('does not throw for a tag name that is forwarded to a component of the app', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const Box = styled(Own)()
    render(<Box as={'section' as never} />)
    expect(calls[0].as).toBe('section')
  })

  it('keeps the styles of a wrapped component when as replaces its base, and the styles of the wrapper come after', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const Inner = styled(View)({ margin: 1 })
    const Outer = styled(Inner)({ padding: 2 })
    render(<Outer as={Own} />)
    expect(calls[0].style).toEqual([{ margin: 1 }, { padding: 2 }])
    expect(calls[0]).not.toHaveProperty('as')
  })

  it('is one element for a wrapped component, with the outer filter instead of the inner one', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const Inner = styled(Own, { shouldForwardProp: (prop) => prop === 'a' })({ margin: 1 })
    const Kept = styled(Inner)({ padding: 2 })
    const Replaced = styled(Inner, { shouldForwardProp: (prop) => prop === 'b' })({ padding: 2 })
    render(
      <>
        <Kept a="1" b="2" />
        <Replaced a="1" b="2" />
      </>
    )
    expect(calls).toHaveLength(2)
    expect(calls[0]).toEqual({ a: '1', style: [{ margin: 1 }, { padding: 2 }] })
    expect(calls[1]).toEqual({ b: '2', style: [{ margin: 1 }, { padding: 2 }] })
  })

  it('gives the styles of the inner component the props the outer one received, before any filter', () => {
    const { styled } = createStyle(theme)
    const { Own, calls } = createOwn('Own')
    const Inner = styled(Own)<{ tone?: string }>(({ tone }) => ({ color: tone }))
    const Outer = styled(Inner, { shouldForwardProp: () => false })()
    render(<Outer tone="red" />)
    expect(calls[0]).toEqual({ style: [{ color: 'red' }] })
  })

  it('flattens over the stand-in of the default style, so a wrapper keeps the inner styles under as', async () => {
    const { createDefaultStyle } = await import('../style')
    const { styled } = createDefaultStyle()
    const { Own, calls } = createOwn('Own')
    const Inner = styled(View, { name: 'Inner' })({ margin: 1 })
    const Outer = styled(Inner)({ padding: 2 })
    render(<Outer as={Own} />)
    expect(calls[0].style).toEqual([{ margin: 1 }, { padding: 2 }])
  })
})

describe('the parts a styled component is made of', () => {
  it('start from the given tag and options when the tag is not registered, and from the registered parts when it is', () => {
    const Base = () => null
    expect(flattenStyled(Base, { name: 'x' })).toEqual({
      base: Base,
      styles: [],
      options: { name: 'x' },
    })
    const component = registerStyled(() => null, {
      base: Base,
      styles: [{ margin: 1 }],
      options: { name: 'Inner' },
    })
    const parts = flattenStyled(component, {})
    expect(parts.base).toBe(Base)
    expect(parts.styles).toEqual([{ margin: 1 }])
    expect(parts.options.name).toBe('Inner')
    expect(parts.options.mapProps).toBeUndefined()
  })
})
