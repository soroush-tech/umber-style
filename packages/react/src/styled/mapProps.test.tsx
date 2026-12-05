import { render } from '@testing-library/react'
import { createRef, type ReactNode, type Ref } from 'react'
import { createCache, createMemorySheet } from '@umber-style/core'
import { createStyle } from '../style/createStyle'
import { createDefaultStyle } from '../style/defaultStyle'

const theme = { palette: { primary: '#0000ff' } }

function setup() {
  const sheet = createMemorySheet()
  const style = createStyle(theme, { prefix: 'm', cache: createCache({ prefix: 'm', sheet }) })
  return { ...style, sheet }
}

const only = (container: Element) => container.firstElementChild as Element

interface ToneProps {
  tone?: string
  as?: string
  className?: string
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

describe('the mapProps option of styled', () => {
  it('gives the mapped props to the function styles, the style prop, the class name and the element', () => {
    const { styled, sheet } = setup()
    const Box = styled('div', {
      mapProps: ({ tone, ...props }: ToneProps) => ({
        ...props,
        // Written into the props that the style functions, the class name and the attributes read.
        hue: tone === 'warm' ? 'red' : 'blue',
        className: `${props.className ?? ''} mapped`.trim(),
        style: { margin: 3 },
        'data-tone': tone,
      }),
    })<ToneProps & { hue?: string }>(({ hue }) => ({ color: hue }))
    const { container } = render(<Box tone="warm" className="given" id="b" />)
    const box = only(container)
    expect(box.getAttributeNames().sort()).toEqual(['class', 'data-tone', 'id'])
    expect(box.getAttribute('data-tone')).toBe('warm')
    expect(box.className).toContain('given mapped')
    const css = sheet.rules.join('')
    expect(css).toContain('color:red')
    expect(css).toContain('margin:3')
    expect(css).not.toContain('color:blue')
  })

  it('reads `as` from the mapped props, which may set it or remove it', () => {
    const { styled } = setup()
    const Setting = styled('div', {
      mapProps: (props: ToneProps) => ({ ...props, as: 'section' }),
    })()
    const Removing = styled('div', {
      mapProps: ({ as: _as, ...props }: ToneProps) => props,
    })()
    const { container } = render(
      <>
        <Setting />
        <Removing as="a" />
      </>
    )
    expect(container.querySelector('section')).not.toBeNull()
    expect(container.querySelectorAll('div')).toHaveLength(1)
    expect(container.querySelector('a')).toBeNull()
  })

  it('passes the ref and the children it returns', () => {
    const { styled } = setup()
    const Box = styled('div', {
      mapProps: (props: ToneProps) => props,
    })<ToneProps>()
    const ref = createRef<HTMLElement>()
    const { container } = render(
      <Box ref={ref}>
        <span>inside</span>
      </Box>
    )
    expect(ref.current).toBe(only(container))
    expect(container.querySelector('div > span')?.textContent).toBe('inside')
  })

  it('runs the outer mapProps first, then the inner one, of a component that wraps another', () => {
    const { styled } = setup()
    const calls: string[] = []
    // The inner one only works on what the outer one gave: it reads `tone`, which the outer one makes.
    const Inner = styled('div', {
      mapProps: (props: { tone?: string; label?: string }) => {
        calls.push('inner')
        return { ...props, 'data-result': `${props.tone}!` }
      },
    })<{ tone?: string; label?: string }>()
    const Outer = styled(Inner, {
      mapProps: ({ label, ...props }: { tone?: string; label?: string }) => {
        calls.push('outer')
        return { ...props, tone: label }
      },
    })()
    const { container } = render(<Outer {...{ label: 'warm' }} />)
    expect(only(container).getAttribute('data-result')).toBe('warm!')
    expect(calls).toEqual(['outer', 'inner'])
    const once = render(<Inner {...{ tone: 'cool' }} />)
    expect(only(once.container).getAttribute('data-result')).toBe('cool!')
  })

  it('has no static and runs nothing for a component that was given none', () => {
    const { styled } = setup()
    const Plain = styled('div')({ margin: 0 })
    expect((Plain as unknown as { _mapProps?: unknown })._mapProps).toBeUndefined()
    const Mapped = styled('div', { mapProps: (props: object) => props })()
    expect((Mapped as unknown as { _mapProps?: unknown })._mapProps).toBeTypeOf('function')
    const { container } = render(<Plain id="p" />)
    expect(only(container).id).toBe('p')
  })

  it('is inherited by styled(X) over the component of the default style, before configure', () => {
    const style = createDefaultStyle()
    const Inner = style.styled('div', {
      mapProps: (props: { tone?: string }) => ({ ...props, 'data-inner': props.tone }),
    })<{ tone?: string }>()
    const Outer = style.styled(Inner, {
      mapProps: (props: { label?: string }) => ({ ...props, tone: props.label }),
    })<{ label?: string }>()
    expect((Outer as unknown as { _mapProps?: unknown })._mapProps).toBeTypeOf('function')
    const sheet = createMemorySheet()
    style.configure({
      prefix: 'lazy',
      cache: createCache({ prefix: 'lazy', sheet }),
    })
    const { container } = render(<Outer {...{ label: 'warm' }} />)
    expect(only(container).getAttribute('data-inner')).toBe('warm')
  })
})
