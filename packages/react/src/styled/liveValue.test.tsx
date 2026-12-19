import { act, render } from '@testing-library/react'
import { Component, createRef, useImperativeHandle, useState, type Ref } from 'react'
import { add, createCache, createDomSheet, type LiveValue } from '@umber-style/core'
import { CacheProvider } from '../cache/CacheProvider'
import { createStyle } from '../style/createStyle'
import type { StyleValueSetter } from '../types'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** The declaration of the variable `name` in the rule that its value has on `:root` (in the theme layer). */
function readRoot(prefix: string, name: string): string | undefined {
  const element = document.head.querySelector<HTMLStyleElement>(
    `style[data-style="${prefix}-values"]`
  )
  for (const outer of element?.sheet?.cssRules ?? []) {
    const { style } = (outer as CSSGroupingRule).cssRules[0] as CSSStyleRule
    if (style[0] === name) return style.getPropertyValue(name)
  }
  return undefined
}

const readName = (value: LiveValue) => /var\((--[^,]+),/.exec(String(value))?.[1] as string

function setup(prefix: string) {
  const style = createStyle({}, { prefix })
  const Box = style.styled('div', { name: 'Box' })({ position: 'absolute' })
  const seen = {
    value: undefined as unknown as LiveValue,
    set: undefined as unknown as StyleValueSetter,
  }
  return { style, Box, seen }
}

describe('a styled component that reads a live value', () => {
  it('has the variable written on its element, set from script, and the rule on :root left as it is', () => {
    const { style, Box, seen } = setup('la')
    function Slider() {
      const [left, setLeft] = style.useStyleValue(10, '%')
      seen.value = left
      seen.set = setLeft
      return <Box data-testid="box" style={{ left }} />
    }
    const { getByTestId } = render(<Slider />)
    const box = getByTestId('box')
    const name = readName(seen.value)
    expect(box.style.getPropertyValue(name)).toBe('10%')
    expect(box.getAttribute('style')).toBe(`${name}: 10%;`)
    act(() => seen.set(40))
    expect(box.style.getPropertyValue(name)).toBe('40%')
    expect(readRoot('la', name)).toBe('10%')
  })

  it('reads a value in a style function, in a nested block, and in the text of a calc', () => {
    const style = createStyle({}, { prefix: 'lb' })
    const Box = style.styled('div')<{ $wide: boolean }>(
      (props) => ({ width: props.$wide ? '100%' : 5 }),
      { '&:hover': { opacity: 0.5 } }
    )
    const values: LiveValue[] = []
    function Probe() {
      const [left] = style.useStyleValue(1, 'px')
      values.push(left)
      return <Box $wide data-testid="box" style={{ '&:hover': { left }, top: add(left, 4) }} />
    }
    const { getByTestId } = render(<Probe />)
    expect(getByTestId('box').style.getPropertyValue(readName(values[0]))).toBe('1px')
  })

  it('removes the variable when the component unmounts', () => {
    const { style, Box, seen } = setup('lc')
    function Slider() {
      const [left, setLeft] = style.useStyleValue(10)
      seen.value = left
      seen.set = setLeft
      return <Box data-testid="box" style={{ left }} />
    }
    const { getByTestId, unmount } = render(<Slider />)
    const box = getByTestId('box')
    const name = readName(seen.value)
    expect(box.style.getPropertyValue(name)).toBe('10')
    unmount()
    expect(box.style.getPropertyValue(name)).toBe('')
  })

  it('attaches to the values of a render and lets go of the values of the one before', () => {
    const style = createStyle({}, { prefix: 'ld' })
    const Box = style.styled('div')({ position: 'absolute' })
    const seen: { first?: LiveValue; second?: LiveValue; toggle?: () => void } = {}
    function Probe() {
      const [first] = style.useStyleValue(1)
      const [second] = style.useStyleValue(2)
      const [isFirst, setIsFirst] = useState(true)
      seen.first = first
      seen.second = second
      seen.toggle = () => setIsFirst((previous) => !previous)
      return <Box data-testid="box" style={{ left: isFirst ? first : second }} />
    }
    const { getByTestId } = render(<Probe />)
    const box = getByTestId('box')
    const [one, two] = [readName(seen.first as LiveValue), readName(seen.second as LiveValue)]
    expect([box.style.getPropertyValue(one), box.style.getPropertyValue(two)]).toEqual(['1', ''])
    act(() => seen.toggle?.())
    expect([box.style.getPropertyValue(one), box.style.getPropertyValue(two)]).toEqual(['', '2'])
  })

  it('keeps the ref of the user, an object or a function, and gives each the element', () => {
    const { style, Box } = setup('le')
    const object = createRef<HTMLDivElement>()
    const calls: (HTMLElement | null)[] = []
    const callback: Ref<HTMLDivElement> = (element) => {
      calls.push(element)
    }
    function Probe({ forward }: { forward: Ref<HTMLDivElement> }) {
      const [left] = style.useStyleValue(3)
      return <Box ref={forward} data-testid="box" style={{ left }} />
    }
    const first = render(<Probe forward={object} />)
    expect(object.current).toBe(first.getByTestId('box'))
    first.unmount()
    expect(object.current).toBeNull()
    const second = render(<Probe forward={callback} />)
    expect(calls).toEqual([second.getByTestId('box')])
    second.unmount()
    expect(calls).toEqual([expect.any(HTMLElement), null])
  })

  it('keeps the ref the same across a render that changes nothing: the user ref is called once and nothing is written again', () => {
    const { style, Box } = setup('lk')
    const calls: (HTMLElement | null)[] = []
    const callback: Ref<HTMLDivElement> = (element) => {
      calls.push(element)
    }
    function Probe({ tick }: { tick: number }) {
      const [left] = style.useStyleValue(3)
      return <Box ref={callback} data-tick={tick} data-testid="box" style={{ left }} />
    }
    const { rerender, getByTestId } = render(<Probe tick={0} />)
    const write = vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty')
    rerender(<Probe tick={1} />)
    rerender(<Probe tick={2} />)
    expect(getByTestId('box').getAttribute('data-tick')).toBe('2')
    expect(calls).toHaveLength(1)
    expect(write).not.toHaveBeenCalled()
    write.mockRestore()
  })

  it('calls the cleanup that a function ref of the user returns, and not the function again with null', () => {
    const { style, Box } = setup('lf')
    const cleanup = vi.fn()
    const calls: (HTMLElement | null)[] = []
    const callback: Ref<HTMLDivElement> = (element) => {
      calls.push(element)
      return cleanup
    }
    function Probe() {
      const [left] = style.useStyleValue(3)
      return <Box ref={callback} style={{ left }} />
    }
    render(<Probe />).unmount()
    expect(calls).toHaveLength(1)
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('renders no ref of its own for an element with no live value', () => {
    const { Box } = setup('lg')
    const object = createRef<HTMLDivElement>()
    const { getByTestId } = render(<Box ref={object} data-testid="box" />)
    expect(object.current).toBe(getByTestId('box'))
    expect(getByTestId('box').hasAttribute('style')).toBe(false)
  })

  it('keeps the rule on :root in step when the element is a component that may not hand its ref on, and when a plain element reads the value too', () => {
    const style = createStyle({}, { prefix: 'lh' })
    const Inner = ({ className }: { className?: string }) => (
      <span data-testid="inner" className={className} />
    )
    const Wrapped = style.styled(Inner)({ position: 'absolute' })
    const seen = {
      value: undefined as unknown as LiveValue,
      set: undefined as unknown as StyleValueSetter,
    }
    function Probe() {
      const [left, setLeft] = style.useStyleValue(1)
      seen.value = left
      seen.set = setLeft
      return (
        <>
          <Wrapped style={{ left }} />
          <p data-testid="plain" className={style.css({ top: left }).className} />
        </>
      )
    }
    const { getByTestId } = render(<Probe />)
    act(() => seen.set(9))
    expect(readRoot('lh', readName(seen.value))).toBe('9')
    expect(getByTestId('inner').hasAttribute('style')).toBe(false)
    expect(getByTestId('plain').hasAttribute('style')).toBe(false)
  })

  it('works under a cache provider', () => {
    const style = createStyle({}, { prefix: 'lj' })
    const Box = style.styled('div')({ position: 'absolute' })
    const cache = createCache({ prefix: 'lj', sheet: createDomSheet('lj', document.head) })
    function Probe() {
      const [left] = style.useStyleValue(2)
      return <Box data-testid="box" style={{ left }} />
    }
    const { getByTestId } = render(
      <CacheProvider value={cache}>
        <Probe />
      </CacheProvider>
    )
    expect(getByTestId('box').getAttribute('style')).toMatch(/^--lj-value-[\w-]+: 2;$/)
  })
})

describe('a styled component that renders a component', () => {
  /** A component that gives its ref to the element with the class. */
  const Forwarding = ({ className, ref }: { className?: string; ref?: Ref<HTMLDivElement> }) => (
    <div data-testid="inner" className={className} ref={ref} />
  )

  function mount(prefix: string, Base: (props: never) => React.ReactNode, ref?: Ref<unknown>) {
    const style = createStyle({}, { prefix })
    const Wrapped = style.styled(Base as never)({
      position: 'absolute',
    }) as unknown as React.ComponentType<{
      ref?: Ref<unknown>
      style: object
    }>
    const seen = {
      value: undefined as unknown as LiveValue,
      set: undefined as unknown as StyleValueSetter,
    }
    function Probe() {
      const [left, setLeft] = style.useStyleValue(10)
      seen.value = left
      seen.set = setLeft
      return <Wrapped ref={ref} style={{ left }} />
    }
    return { ...render(<Probe />), seen, name: () => readName(seen.value) }
  }

  it('writes the variable on the element that gets its ref, and leaves the rule on :root as it is', () => {
    const { getByTestId, seen, name } = mount('ma', Forwarding as never)
    const inner = getByTestId('inner')
    expect(inner.style.getPropertyValue(name())).toBe('10')
    act(() => seen.set(40))
    expect(inner.style.getPropertyValue(name())).toBe('40')
    expect(readRoot('ma', name())).toBe('10')
  })

  it('roots the values of a component that drops the ref, so that its rule follows', () => {
    const Dropping = ({ className }: { className?: string }) => (
      <div data-testid="inner" className={className} />
    )
    const { getByTestId, seen, name } = mount('mb', Dropping as never)
    expect(getByTestId('inner').style.getPropertyValue(name())).toBe('')
    act(() => seen.set(40))
    expect(readRoot('mb', name())).toBe('40')
  })

  it('roots the values of a component that gives the ref to an element without the class', () => {
    const Inside = ({ className, ref }: { className?: string; ref?: Ref<HTMLElement> }) => (
      <div data-testid="inner" className={className}>
        <span data-testid="deep" ref={ref} />
      </div>
    )
    const { getByTestId, seen, name } = mount('mc', Inside as never)
    expect(getByTestId('deep').style.getPropertyValue(name())).toBe('')
    act(() => seen.set(40))
    expect(readRoot('mc', name())).toBe('40')
  })

  it('roots the values when the ref is a class component instance', () => {
    class Instance extends Component<{ className?: string }> {
      render() {
        return <div data-testid="inner" className={this.props.className} />
      }
    }
    const { getByTestId, seen, name } = mount('md', Instance as never)
    expect(getByTestId('inner').style.getPropertyValue(name())).toBe('')
    act(() => seen.set(40))
    expect(readRoot('md', name())).toBe('40')
  })

  it('roots the values when the ref is not an element that takes a style', () => {
    const Handle = ({ ref }: { className?: string; ref?: Ref<object> }) => {
      useImperativeHandle(ref, () => ({ nodeType: 1 }))
      return null
    }
    const { seen, name } = mount('me', Handle as never)
    act(() => seen.set(40))
    expect(readRoot('me', name())).toBe('40')
  })

  it('gives the ref of the user what the component gives, an object or a function, once across renders', () => {
    const object = createRef<HTMLDivElement>()
    const first = mount('mf', Forwarding as never, object)
    expect(object.current).toBe(first.getByTestId('inner'))
    first.unmount()
    expect(object.current).toBeNull()
    document.body.innerHTML = ''
    const calls: unknown[] = []
    const callback = (element: unknown) => {
      calls.push(element)
    }
    const second = mount('mg', Forwarding as never, callback)
    act(() => second.seen.set(2))
    second.rerender(<></>)
    expect(calls).toEqual([expect.any(HTMLElement), null])
  })

  it('keeps the same ref across a render that changes nothing', () => {
    const style = createStyle({}, { prefix: 'mh' })
    const Wrapped = style.styled(Forwarding)({ position: 'absolute' })
    const calls: unknown[] = []
    const callback = (element: unknown) => {
      calls.push(element)
    }
    function Probe({ tick }: { tick: number }) {
      const [left] = style.useStyleValue(3)
      return <Wrapped ref={callback} data-tick={tick} style={{ left }} />
    }
    const { rerender } = render(<Probe tick={0} />)
    rerender(<Probe tick={1} />)
    rerender(<Probe tick={2} />)
    expect(calls).toHaveLength(1)
  })
})
