import { act, render } from '@testing-library/react'
import { StrictMode, useEffect } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expectTypeOf } from 'vitest'
import {
  add,
  createCache,
  createDomSheet,
  multiply,
  type LivePercent,
  type LiveValue,
} from '@umber-style/core'
import { dir } from '@umber-style/rtl'
import { CacheProvider } from '../cache/CacheProvider'
import { createStyle } from '../style/createStyle'
import type { StyleValueSetter } from '../types'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** The declarations of the variables in the element of the values of `prefix`, by name. */
function readDeclared(prefix: string, page: Document = document): Record<string, string> {
  const element = page.head.querySelector<HTMLStyleElement>(`style[data-style="${prefix}-values"]`)
  const declared: Record<string, string> = {}
  for (const outer of element?.sheet?.cssRules ?? []) {
    const { style } = (outer as CSSGroupingRule).cssRules[0] as CSSStyleRule
    declared[style[0]] = style.getPropertyValue(style[0])
  }
  return declared
}

/** The variables that `element` has in its own declaration, by name: what a styled element is written for the values it reads. */
function readThumb(element: HTMLElement): Record<string, string> {
  const written: Record<string, string> = {}
  for (const name of Array.from(element.style)) written[name] = element.style.getPropertyValue(name)
  return written
}

/** A slider thumb whose left side reads a value; it records each render and hands out what it has. */
function createSlider(prefix: string) {
  const style = createStyle({}, { prefix })
  const Thumb = style.styled('div', { name: 'Thumb' })({ position: 'absolute' })
  const seen = {
    renders: 0,
    value: undefined as unknown as LiveValue,
    sets: [] as StyleValueSetter[],
  }
  function Slider() {
    const [left, setLeft] = style.useStyleValue(10, '%')
    seen.renders += 1
    seen.value = left
    seen.sets.push(setLeft)
    return <Thumb data-testid="thumb" style={{ left: `${left}`, top: multiply(left, 2) }} />
  }
  return { style, Slider, seen }
}

describe('useStyleValue', () => {
  it('gives a value and a setter, as useState does, typed so that the value is no number', () => {
    const { Slider, seen } = createSlider('sa')
    render(<Slider />)
    const [value, set] = [seen.value, seen.sets[0]]
    expectTypeOf(value.get()).toEqualTypeOf<number>()
    expectTypeOf(set).toEqualTypeOf<StyleValueSetter>()
    // @ts-expect-error A value is a reference to a variable: arithmetic on it is a type error.
    expect(value + 1).toMatch(/^var\(--sa-value-\w+, 10%\)1$/)
    expectTypeOf(add(value, 4)).toEqualTypeOf<string | number>()
    expect(value.get()).toBe(10)
    expect(String(value)).toMatch(/^var\(--sa-value-\w+, 10%\)$/)
  })

  it('declares the variable while the component is mounted, and changes it in place with no render', () => {
    const { Slider, seen } = createSlider('sb')
    const { getByTestId } = render(<Slider />)
    const className = getByTestId('thumb').className
    const name = String(seen.value).slice(4).split(',')[0]
    expect(readDeclared('sb')).toEqual({ [name]: '10%' })
    act(() => {
      for (let step = 1; step <= 300; step += 1) seen.sets[0](step / 10)
    })
    // The styled element reads the value, so each set is written on it; the rule on :root stays as it was.
    expect(getByTestId('thumb').style.getPropertyValue(name)).toBe('30%')
    expect(readDeclared('sb')).toEqual({ [name]: '10%' })
    expect(seen.value.get()).toBe(30)
    expect(seen.renders).toBe(1)
    expect(getByTestId('thumb').className).toBe(className)
  })

  it('changes the rule on :root while nothing is attached, for a plain element that reads the value in its own style', () => {
    const style = createStyle({}, { prefix: 'sx' })
    const seen = {
      value: undefined as unknown as LiveValue,
      set: undefined as unknown as StyleValueSetter,
    }
    function Plain() {
      const [width, setWidth] = style.useStyleValue(10, 'px')
      seen.value = width
      seen.set = setWidth
      return <div data-testid="plain" style={{ width: `${width}` }} />
    }
    const { getByTestId } = render(<Plain />)
    const name = String(seen.value).slice(4).split(',')[0]
    act(() => seen.set(40))
    expect(readDeclared('sx')).toEqual({ [name]: '40px' })
    expect(getByTestId('plain').style.width).toBe(`var(${name}, 10px)`)
  })

  it('takes a function of the number before, and keeps one setter for the life of the component', () => {
    const { Slider, seen } = createSlider('sc')
    const { rerender, getByTestId } = render(<Slider />)
    act(() => seen.sets[0]((previous) => previous + 5))
    act(() => seen.sets[0]((previous) => previous * 2))
    rerender(<Slider />)
    expect(seen.value.get()).toBe(30)
    expect(Object.values(readThumb(getByTestId('thumb')))).toEqual(['30%'])
    expect(seen.sets[1]).toBe(seen.sets[0])
  })

  it('gives each component a variable of its own, on one shared prototype', () => {
    const style = createStyle({}, { prefix: 'sd' })
    const values: LiveValue[] = []
    function Probe({ initial }: { initial: number }) {
      const [value] = style.useStyleValue(initial)
      values.push(value)
      return null
    }
    render(
      <>
        <Probe initial={1} />
        <Probe initial={2} />
      </>
    )
    const [first, second] = values
    expect(String(first)).not.toBe(String(second))
    expect(first.get).toBe(second.get)
    expect(Object.values(readDeclared('sd'))).toEqual(['1', '2'])
  })

  it('removes its rule when the component unmounts, and a later set changes only the number', () => {
    const { Slider, seen } = createSlider('se')
    const { unmount } = render(<Slider />)
    unmount()
    expect(readDeclared('se')).toEqual({})
    seen.sets[0](40)
    expect(seen.value.get()).toBe(40)
    expect(readDeclared('se')).toEqual({})
  })

  it('declares one rule under strict mode, with the number set before the second mount', () => {
    const style = createStyle({}, { prefix: 'sf' })
    const Thumb = style.styled('div')({ position: 'absolute' })
    function Probe() {
      const [value, setValue] = style.useStyleValue(0, 'px')
      useEffect(() => setValue(7), [setValue])
      return <Thumb data-testid="thumb" style={{ left: value }} />
    }
    const { getByTestId } = render(
      <StrictMode>
        <Probe />
      </StrictMode>
    )
    // Strict mode detaches the element once, and the last one gone brings the rule to the number held.
    expect(Object.values(readDeclared('sf'))).toEqual(['7px'])
    expect(Object.values(readThumb(getByTestId('thumb')))).toEqual(['7px'])
  })

  it('hydrates a server page with the same reference, and declares its rule once', () => {
    const { Slider, seen } = createSlider('sh')
    const container = document.createElement('div')
    container.innerHTML = renderToString(<Slider />)
    document.body.appendChild(container)
    const serverClass = (container.firstElementChild as HTMLElement).className
    const serverValue = String(seen.value)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let root: ReturnType<typeof hydrateRoot> | undefined
    act(() => {
      root = hydrateRoot(container, <Slider />)
    })
    expect(error).not.toHaveBeenCalled()
    expect(String(seen.value)).toBe(serverValue)
    expect((container.firstElementChild as HTMLElement).className).toBe(serverClass)
    expect(Object.values(readDeclared('sh'))).toEqual(['10%'])
    const thumb = container.firstElementChild as HTMLElement
    expect(Object.values(readThumb(thumb))).toEqual(['10%'])
    act(() => seen.sets[1](50))
    expect(Object.values(readThumb(thumb))).toEqual(['50%'])
    expect(Object.values(readDeclared('sh'))).toEqual(['10%'])
    act(() => root?.unmount())
    error.mockRestore()
  })

  it('names its variable after the prefix of a CacheProvider above, and declares it in the document of that cache', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const frame = iframe.contentDocument as Document
    const cache = createCache({ prefix: 'frame', sheet: createDomSheet('frame', frame.head) })
    const style = createStyle({}, { prefix: 'sg' })
    const values: LiveValue[] = []
    function Probe() {
      const [value] = style.useStyleValue(3)
      values.push(value)
      return null
    }
    render(
      <CacheProvider value={cache}>
        <Probe />
      </CacheProvider>
    )
    expect(String(values[0])).toMatch(/^var\(--frame-value-\w+, 3\)$/)
    expect(Object.values(readDeclared('frame', frame))).toEqual(['3'])
    expect(readDeclared('frame')).toEqual({})
  })
})

describe('useStyleValue given straight into a style, and with a percentage', () => {
  it('writes the value given as a property value as its reference, as the template of its text does', () => {
    const style = createStyle({}, { prefix: 'sk' })
    const Thumb = style.styled('div', { name: 'Thumb' })({ position: 'absolute' })
    let set: StyleValueSetter | undefined
    function Slider() {
      const [left, setLeft] = style.useStyleValue(10, '%')
      set = setLeft
      return (
        <>
          <Thumb data-testid="object" style={{ left }} />
          <Thumb data-testid="text" style={{ left: `${left}` }} />
          <Thumb
            data-testid="nested"
            style={{ '&:hover': { left }, '@media (min-width: 1px)': { top: [left, '5px'] } }}
          />
        </>
      )
    }
    const { getByTestId } = render(<Slider />)
    expect(getByTestId('object').className).toBe(getByTestId('text').className)
    const css = [...document.head.querySelectorAll('style')].map((tag) => tag.textContent).join('')
    expect(css).toMatch(/left:var\(--sk-value-\w+, 10%\)/)
    expect(css).not.toContain('[object Object]')
    const className = getByTestId('object').className
    act(() => set?.(30))
    for (const id of ['object', 'text', 'nested']) {
      expect(Object.values(readThumb(getByTestId(id)))).toEqual(['30%'])
    }
    expect(Object.values(readDeclared('sk'))).toEqual(['10%'])
    expect(getByTestId('object').className).toBe(className)
  })

  it('reads the unit from a percentage, and takes a percentage as text or a number, which keeps the unit', () => {
    const style = createStyle({}, { prefix: 'sl' })
    const seen: {
      value?: LiveValue<LivePercent>
      set?: StyleValueSetter<LivePercent>
      renders: number
    } = {
      renders: 0,
    }
    const Thumb = style.styled('div')({ position: 'absolute' })
    function Slider() {
      const [left, setLeft] = style.useStyleValue('10%')
      seen.renders += 1
      seen.value = left
      seen.set = setLeft
      return <Thumb data-testid="thumb" style={{ left }} />
    }
    const { getByTestId } = render(<Slider />)
    const read = () => Object.values(readThumb(getByTestId('thumb')))
    const [value, set] = [
      seen.value as LiveValue<LivePercent>,
      seen.set as StyleValueSetter<LivePercent>,
    ]
    expectTypeOf(value.get()).toEqualTypeOf<LivePercent>()
    expectTypeOf(set).toEqualTypeOf<StyleValueSetter<LivePercent>>()
    expect(String(value)).toMatch(/^var\(--sl-value-\w+, 10%\)$/)
    expect(value.get()).toBe('10%')
    expect(read()).toEqual(['10%'])
    act(() => set('40%'))
    expect(read()).toEqual(['40%'])
    expect(value.get()).toBe('40%')
    act(() => set(12.5))
    expect(read()).toEqual(['12.5%'])
    act(() => set((previous) => `${Number.parseFloat(previous) + 7.5}%`))
    expect(value.get()).toBe('20%')
    act(() => set((previous) => Number.parseFloat(previous) * 2))
    expect(read()).toEqual(['40%'])
    expect(seen.renders).toBe(1)
  })

  it('throws a TypeError for a percentage set with a unit that is not %', () => {
    const style = createStyle({}, { prefix: 'sm' })
    let set: StyleValueSetter<LivePercent> | undefined
    function Slider() {
      set = style.useStyleValue('10%')[1]
      return null
    }
    render(<Slider />)
    expect(() => set?.('40px' as LivePercent)).toThrow(TypeError)
  })
})

describe('useStyleValue in dir()', () => {
  it('writes the reference under the direction, and a set writes the element', () => {
    const style = createStyle({}, { prefix: 'rd' })
    const Thumb = style.styled('div')({ position: 'absolute' })
    let set: StyleValueSetter = () => {}
    let name = ''
    function Slider() {
      const [left, setLeft] = style.useStyleValue(10, 'px')
      set = setLeft
      name = String(left).slice(4).split(',')[0]
      return <Thumb style={{ marginLeft: dir({ ltr: left, rtl: 0 }) }} />
    }
    const { container } = render(<Slider />)
    act(() => set(30))
    const element = container.firstElementChild as HTMLElement
    expect(readThumb(element)).toEqual({ [name]: '30px' })
    const rules = Array.from(document.head.querySelectorAll('style'))
      .flatMap((sheet) => Array.from(sheet.sheet?.cssRules ?? [], (rule) => rule.cssText))
      .join('')
    expect(rules).toContain(`margin-left: var(${name}, 10px);`)
    expect(rules).not.toContain(')px')
  })
})
