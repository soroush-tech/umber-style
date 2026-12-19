import { createPortal, flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import type { ReactNode, Ref } from 'react'
import { createCache, createDomSheet, type LiveValue } from '@umber-style/core'
import { CacheProvider } from '../cache/CacheProvider'
import { createStyle } from '../style/createStyle'
import type { StyleValueSetter } from '../types'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) flushSync(() => root.unmount())
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

/** A real React render into the real document. */
function renderInPage(node: ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  flushSync(() => root.render(node))
}

/** The number of rules in every style sheet of `page`, nested rules included. */
function countRules(page: Document = document): number {
  const count = (rules: CSSRuleList): number =>
    [...rules].reduce(
      (total, rule) =>
        total + 1 + ('cssRules' in rule ? count((rule as CSSGroupingRule).cssRules) : 0),
      0
    )
  return [...page.styleSheets].reduce((total, sheet) => total + count(sheet.cssRules), 0)
}

/** A thumb whose left side is a value in px; it counts its renders and hands out its setter. */
function createThumb(prefix: string, transition?: string, isDirect = false) {
  const style = createStyle({}, { prefix })
  const Box = style.styled('div', { name: 'Box' })({
    position: 'absolute',
    width: 10,
    height: 10,
    transition,
  })
  const seen = {
    renders: 0,
    set: undefined as unknown as StyleValueSetter,
    value: undefined as unknown as LiveValue,
  }
  function Thumb() {
    const [left, setLeft] = style.useStyleValue(0, 'px')
    seen.renders += 1
    seen.set = setLeft
    seen.value = left
    return <Box data-testid={`${prefix}-thumb`} style={isDirect ? { left } : { left: `${left}` }} />
  }
  return { style, Thumb, seen }
}

const readLeft = (element: Element) => getComputedStyle(element).left

describe('useStyleValue in a browser', () => {
  it('writes the variable on the styled element that reads it, with the rule on :root left as it was', () => {
    const { Thumb, seen } = createThumb('vb', undefined, true)
    renderInPage(<Thumb />)
    const element = document.querySelector('[data-testid="vb-thumb"]') as HTMLElement
    const name = /var\((--[^,]+),/.exec(String(seen.value))?.[1] as string
    const readRoot = () => {
      const sheet = document.head.querySelector('style[data-style="vb-values"]') as HTMLStyleElement
      const outer = sheet.sheet?.cssRules[0] as CSSGroupingRule
      return (outer.cssRules[0] as CSSStyleRule).style.getPropertyValue(name)
    }
    expect(element.style.getPropertyValue(name)).toBe('0px')
    seen.set(42)
    expect(readLeft(element)).toBe('42px')
    expect(element.style.getPropertyValue(name)).toBe('42px')
    expect(readRoot()).toBe('0px')
  })

  it('changes the computed value of a styled component over a component, written on the element its ref reaches or kept on :root when it never does', () => {
    const style = createStyle({}, { prefix: 've' })
    const Forwarding = ({ className, ref }: { className?: string; ref?: Ref<HTMLDivElement> }) => (
      <div data-testid="forwarded" className={className} ref={ref} />
    )
    const Dropping = ({ className }: { className?: string }) => (
      <div data-testid="dropped" className={className} />
    )
    const Forwarded = style.styled(Forwarding)({ position: 'absolute' })
    const Dropped = style.styled(Dropping)({ position: 'absolute' })
    let set: StyleValueSetter | undefined
    function Both() {
      const [left, setLeft] = style.useStyleValue(0, 'px')
      set = setLeft
      return (
        <>
          <Forwarded style={{ left }} />
          <Dropped style={{ left }} />
        </>
      )
    }
    renderInPage(<Both />)
    const forwarded = document.querySelector('[data-testid="forwarded"]') as HTMLElement
    const dropped = document.querySelector('[data-testid="dropped"]') as HTMLElement
    set?.(19)
    expect(readLeft(forwarded)).toBe('19px')
    expect(readLeft(dropped)).toBe('19px')
  })

  it('changes the computed value of a sibling that a nested selector of a styled element reaches', () => {
    const style = createStyle({}, { prefix: 'vd' })
    let set: StyleValueSetter | undefined
    function Siblings() {
      const [left, setLeft] = style.useStyleValue(0, 'px')
      set = setLeft
      const Item = style.styled('div')({ position: 'absolute', '& + &': { left } })
      return (
        <>
          <Item data-testid="first" />
          <Item data-testid="second" />
        </>
      )
    }
    renderInPage(<Siblings />)
    const second = document.querySelector('[data-testid="second"]') as HTMLElement
    expect(readLeft(second)).toBe('0px')
    set?.(23)
    expect(readLeft(second)).toBe('23px')
  })

  it('changes the computed value of a plain sibling that a sibling combinator inside :is() reaches', () => {
    const style = createStyle({}, { prefix: 'vi' })
    let set: StyleValueSetter | undefined
    function Siblings() {
      const [left, setLeft] = style.useStyleValue(0, 'px')
      set = setLeft
      const Item = style.styled('div')({ position: 'absolute', ':is(& + div)': { left } })
      return (
        <>
          <Item data-testid="first" />
          <div data-testid="plain" />
        </>
      )
    }
    renderInPage(<Siblings />)
    const plain = document.querySelector('[data-testid="plain"]') as HTMLElement
    expect(readLeft(plain)).toBe('0px')
    set?.(31)
    expect(readLeft(plain)).toBe('31px')
  })

  it('changes the computed value of a plain element that has the class of css() as well', () => {
    const style = createStyle({}, { prefix: 'vc' })
    let set: StyleValueSetter | undefined
    function Plain() {
      const [left, setLeft] = style.useStyleValue(0, 'px')
      set = setLeft
      return (
        <div data-testid="plain" className={style.css({ position: 'absolute', left }).className} />
      )
    }
    renderInPage(<Plain />)
    const element = document.querySelector('[data-testid="plain"]') as HTMLElement
    expect(readLeft(element)).toBe('0px')
    set?.(17)
    expect(readLeft(element)).toBe('17px')
    expect(element.hasAttribute('style')).toBe(false)
  })

  it('changes the computed width of a plain element that writes the value in its own style', () => {
    const style = createStyle({}, { prefix: 'vh' })
    let set: StyleValueSetter | undefined
    function Plain() {
      const [width, setWidth] = style.useStyleValue(10, 'px')
      set = setWidth
      return <div data-testid="plain" style={{ width: `${width}` }} />
    }
    renderInPage(<Plain />)
    const element = document.querySelector('[data-testid="plain"]') as HTMLElement
    expect(getComputedStyle(element).width).toBe('10px')
    set?.(40)
    expect(getComputedStyle(element).width).toBe('40px')
  })

  it('changes the computed value at each of 300 calls of the setter, with no rule written or removed and one render', () => {
    const { Thumb, seen } = createThumb('va')
    renderInPage(<Thumb />)
    const element = document.querySelector('[data-testid="va-thumb"]') as HTMLElement
    const className = element.className
    const rules = countRules()
    expect(readLeft(element)).toBe('0px')
    for (let step = 1; step <= 300; step += 1) {
      seen.set(step)
      expect(readLeft(element)).toBe(`${step}px`)
    }
    expect(countRules()).toBe(rules)
    expect(seen.renders).toBe(1)
    expect(element.className).toBe(className)
    expect(seen.value.get()).toBe(300)
  })

  it('takes the value straight in a style: { left } sets the computed value, and a set changes it with no new rule and no render', () => {
    const { Thumb, seen } = createThumb('vf', undefined, true)
    renderInPage(<Thumb />)
    const element = document.querySelector('[data-testid="vf-thumb"]') as HTMLElement
    const className = element.className
    const rules = countRules()
    expect(readLeft(element)).toBe('0px')
    for (let step = 1; step <= 300; step += 1) {
      seen.set(step)
      expect(readLeft(element)).toBe(`${step}px`)
    }
    expect(countRules()).toBe(rules)
    expect(seen.renders).toBe(1)
    expect(element.className).toBe(className)
  })

  it('reads a percentage as the unit: a first value of 10% is 10% of the parent, and a set of 40% or of a number changes it', () => {
    const style = createStyle({}, { prefix: 'vg' })
    const Box = style.styled('div', { name: 'Box' })({ position: 'absolute', width: 10 })
    let set: StyleValueSetter<`${number}%`> | undefined
    function Thumb() {
      const [left, setLeft] = style.useStyleValue('10%')
      set = setLeft
      return <Box data-testid="vg-thumb" style={{ left }} />
    }
    const Frame = style.styled('div', { name: 'Frame' })({ position: 'relative', width: 200 })
    renderInPage(
      <Frame>
        <Thumb />
      </Frame>
    )
    const element = document.querySelector('[data-testid="vg-thumb"]') as HTMLElement
    expect(readLeft(element)).toBe('20px')
    set?.('40%')
    expect(readLeft(element)).toBe('80px')
    set?.(25)
    expect(readLeft(element)).toBe('50px')
  })

  it('is declared inside the theme layer of the engine, which the page CSS outside every layer still beats for the property', () => {
    const { Thumb, seen } = createThumb('vb')
    renderInPage(<Thumb />)
    const element = document.querySelector('[data-testid="vb-thumb"]') as HTMLElement
    const values = document.querySelector('style[data-style="vb-values"]') as HTMLStyleElement
    const [outer] = values.sheet?.cssRules ?? []
    expect(outer).toBeInstanceOf(CSSLayerBlockRule)
    expect((outer as CSSLayerBlockRule).name).toBe('vb-theme')
    seen.set(40)
    expect(readLeft(element)).toBe('40px')
    const page = document.createElement('style')
    page.textContent = '[data-testid="vb-thumb"]{left:5px}'
    document.head.appendChild(page)
    expect(readLeft(element)).toBe('5px')
    page.remove()
    seen.set(41)
    expect(readLeft(element)).toBe('41px')
  })

  it('runs a transition on the property that reads the variable, when the setter changes it', () => {
    const { Thumb, seen } = createThumb('vc', 'left 2s linear')
    renderInPage(<Thumb />)
    const element = document.querySelector('[data-testid="vc-thumb"]') as HTMLElement
    expect(readLeft(element)).toBe('0px')
    seen.set(200)
    const [transition] = element.getAnimations()
    expect(transition).toBeInstanceOf(CSSTransition)
    expect((transition as CSSTransition).transitionProperty).toBe('left')
    transition.pause()
    transition.currentTime = 1000
    expect(readLeft(element)).toBe('100px')
    expect(seen.renders).toBe(1)
  })

  it('is declared in the sheet of another document under a CacheProvider whose cache writes there', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const frame = iframe.contentDocument as Document
    const cache = createCache({ prefix: 'vd', sheet: createDomSheet('vd', frame.head) })
    const { Thumb, seen } = createThumb('vm')
    renderInPage(<CacheProvider value={cache}>{createPortal(<Thumb />, frame.body)}</CacheProvider>)
    const element = frame.querySelector('[data-testid="vm-thumb"]') as HTMLElement
    expect(String(seen.value)).toMatch(/^var\(--vd-value-\w+, 0px\)$/)
    expect(frame.querySelector('style[data-style="vd-values"]')).not.toBeNull()
    expect(document.querySelector('style[data-style="vd-values"]')).toBeNull()
    const rules = countRules(frame)
    for (let step = 1; step <= 30; step += 1) {
      seen.set(step * 2)
      expect(getComputedStyle(element).left).toBe(`${step * 2}px`)
    }
    expect(countRules(frame)).toBe(rules)
    expect(seen.renders).toBe(1)
  })

  it('removes its rule when the component unmounts', () => {
    const { Thumb } = createThumb('ve')
    renderInPage(<Thumb />)
    const values = document.querySelector('style[data-style="ve-values"]') as HTMLStyleElement
    expect(values.sheet?.cssRules).toHaveLength(1)
    for (const root of roots.splice(0)) flushSync(() => root.unmount())
    expect(values.sheet?.cssRules).toHaveLength(0)
  })
})
