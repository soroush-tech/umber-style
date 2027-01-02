import { type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { userEvent } from 'vitest/browser'
import { dir, keep, rtl } from '@umber-style/rtl'
import { configure, Direction, styled, StyleSheet } from '../index'

// The default style of the program, configured as an app that speaks right to left configures it.
configure({ prefix: 'dirs', plugins: [rtl()] })

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) flushSync(() => root.unmount())
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
})

/** A real React render into the real document; it returns the container and how to render again. */
function renderInPage(node: ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  flushSync(() => root.render(node))
  const find = (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement
  return { container, find }
}

/** The box an element is placed in: 300 pixels wide. */
const Frame = styled('div', { name: 'Frame' })({ position: 'relative', width: 300, height: 60 })

/** An element with something on each kind of side: position, margin, padding, border, corner, translation. */
const Box = styled('div', { name: 'Box' })({
  position: 'absolute',
  left: 10,
  top: 5,
  width: 50,
  height: 20,
  marginLeft: 7,
  paddingLeft: 3,
  paddingRight: 1,
  scrollMarginLeft: 9,
  scrollPadding: '1px 2px 3px 4px',
  borderLeftWidth: 4,
  borderLeftStyle: 'solid',
  borderTopLeftRadius: 6,
  transform: 'translateX(5px)',
})

/** How far the box is from the left edge of its frame, and from the right one. */
function readOffsets(frame: HTMLElement, box: HTMLElement) {
  const outer = frame.getBoundingClientRect()
  const inner = box.getBoundingClientRect()
  return {
    fromLeft: inner.left - outer.left,
    fromRight: outer.right - inner.right,
    width: inner.width,
  }
}

const PAIRS: [keyof CSSStyleDeclaration, keyof CSSStyleDeclaration][] = [
  ['left', 'right'],
  ['marginLeft', 'marginRight'],
  ['paddingLeft', 'paddingRight'],
  ['paddingRight', 'paddingLeft'],
  ['scrollMarginLeft', 'scrollMarginRight'],
  ['scrollPaddingLeft', 'scrollPaddingRight'],
  ['borderLeftWidth', 'borderRightWidth'],
  ['borderLeftStyle', 'borderRightStyle'],
  ['borderTopLeftRadius', 'borderTopRightRadius'],
]

/** An element whose shadow offset is a custom property, as the theme tokens are. */
const Edge = styled('div', { name: 'Edge' })({
  '--w': '4px',
  width: 20,
  height: 20,
  boxShadow: 'inset var(--w) 0 0 red',
})

describe('a shadow offset that is a bare var(), in a real browser', () => {
  it('casts the shadow to the mirrored side under dir="rtl"', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Edge data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <Edge data-testid="rtl" />
        </Direction>
      </>
    )
    expect(getComputedStyle(page.find('ltr')).boxShadow).toBe(
      'rgb(255, 0, 0) 4px 0px 0px 0px inset'
    )
    expect(getComputedStyle(page.find('rtl')).boxShadow).toBe(
      'rgb(255, 0, 0) -4px 0px 0px 0px inset'
    )
  })
})

describe('one class for both directions, in a real browser', () => {
  it('gives an element under dir="rtl" the mirrored box of the same element under dir="ltr"', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Frame data-testid="ltr-frame">
            <Box data-testid="ltr" />
          </Frame>
        </Direction>
        <Direction dir="rtl">
          <Frame data-testid="rtl-frame">
            <Box data-testid="rtl" />
          </Frame>
        </Direction>
      </>
    )
    const [ltr, rtlBox] = [page.find('ltr'), page.find('rtl')]
    expect(rtlBox.className).toBe(ltr.className)
    const ltrOffsets = readOffsets(page.find('ltr-frame'), ltr)
    const rtlOffsets = readOffsets(page.find('rtl-frame'), rtlBox)
    // left 10 + margin 7 + translation 5 from the left edge, and the same from the right edge.
    expect(ltrOffsets.fromLeft).toBe(22)
    expect(rtlOffsets.fromRight).toBe(22)
    expect(rtlOffsets.width).toBe(ltrOffsets.width)
    const ltrStyle = getComputedStyle(ltr)
    const rtlStyle = getComputedStyle(rtlBox)
    for (const [side, mirror] of PAIRS) {
      expect(rtlStyle[mirror]).toBe(ltrStyle[side])
      expect(rtlStyle[side]).toBe(ltrStyle[mirror])
    }
    expect(ltrStyle.transform).toBe('matrix(1, 0, 0, 1, 5, 0)')
    expect(rtlStyle.transform).toBe('matrix(1, 0, 0, 1, -5, 0)')
    // The wrapper of Direction takes no space.
    expect(getComputedStyle(ltr.closest('[dir]') as Element).display).toBe('contents')
  })

  it('does not mirror an area under Direction dir="ltr" inside a right-to-left page', () => {
    document.documentElement.dir = 'rtl'
    const page = renderInPage(
      <>
        <Frame data-testid="page-frame">
          <Box data-testid="page" />
        </Frame>
        <Direction dir="ltr">
          <Frame data-testid="area-frame">
            <Box data-testid="area" />
          </Frame>
        </Direction>
      </>
    )
    expect(readOffsets(page.find('page-frame'), page.find('page')).fromRight).toBe(22)
    expect(readOffsets(page.find('area-frame'), page.find('area')).fromLeft).toBe(22)
  })

  it('mirrors the page when <html dir> changes at run time, with no render and no new class', () => {
    let renders = 0
    function Counted() {
      renders++
      return <Box data-testid="box" />
    }
    const page = renderInPage(
      <Frame data-testid="frame">
        <Counted />
      </Frame>
    )
    const box = page.find('box')
    const { className } = box
    expect(readOffsets(page.find('frame'), box).fromLeft).toBe(22)
    document.documentElement.dir = 'rtl'
    expect(readOffsets(page.find('frame'), box).fromRight).toBe(22)
    expect(box.className).toBe(className)
    expect(renders).toBe(1)
    document.documentElement.dir = 'ltr'
    expect(readOffsets(page.find('frame'), box).fromLeft).toBe(22)
  })

  it('writes each side of a dir() value under its direction, and nothing for a side left out', () => {
    const Tagged = styled('div', { name: 'Tagged' })({
      marginTop: dir({ ltr: 2, rtl: 4 }),
      marginLeft: dir({ rtl: 6 }),
    })
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Tagged data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <Tagged data-testid="rtl" />
        </Direction>
      </>
    )
    const ltrStyle = getComputedStyle(page.find('ltr'))
    const rtlStyle = getComputedStyle(page.find('rtl'))
    expect([ltrStyle.marginTop, ltrStyle.marginLeft, ltrStyle.marginRight]).toEqual([
      '2px',
      '0px',
      '0px',
    ])
    expect([rtlStyle.marginTop, rtlStyle.marginLeft, rtlStyle.marginRight]).toEqual([
      '4px',
      '6px',
      '0px',
    ])
  })
})

/** An absolutely placed box: `keep()` holds its `left` and its border, `dir()` gives its margins per direction. */
const Kept = styled('div', { name: 'Kept' })({
  position: 'absolute',
  left: keep(10),
  top: 0,
  width: 50,
  height: 20,
  borderRightWidth: keep(4),
  borderRightStyle: keep('solid'),
  marginLeft: dir({ ltr: 1, rtl: 6 }),
  marginTop: dir({ ltr: 2, rtl: 2 }),
})

/** An element with a margin on its right in right to left only. */
const One = styled('div', { name: 'One' })({ marginRight: dir({ rtl: 9 }) })

describe('keep() and dir() with rtl(), in a real browser', () => {
  it('keeps what keep() gives physical in both directions, and gives dir() its side of each', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Kept data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <Kept data-testid="rtl" />
        </Direction>
      </>
    )
    const read = (id: string) => {
      const computed = getComputedStyle(page.find(id))
      return [computed.left, computed.borderRightWidth, computed.borderLeftWidth]
    }
    expect(read('ltr')).toEqual(['10px', '4px', '0px'])
    expect(read('rtl')).toEqual(['10px', '4px', '0px'])
    const ltr = getComputedStyle(page.find('ltr'))
    const rtlStyle = getComputedStyle(page.find('rtl'))
    expect([ltr.marginLeft, rtlStyle.marginLeft]).toEqual(['1px', '6px'])
    expect([ltr.marginTop, rtlStyle.marginTop]).toEqual(['2px', '2px'])
  })

  it('writes one side of dir() for that direction only', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <One data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <One data-testid="rtl" />
        </Direction>
      </>
    )
    expect(getComputedStyle(page.find('ltr')).marginRight).toBe('0px')
    expect(getComputedStyle(page.find('rtl')).marginRight).toBe('9px')
  })
})

describe('the order of the classes of a component under both directions, in a real browser', () => {
  /** The margin of `element` on the side of the start of its direction. */
  const startMargin = (element: Element) => {
    const computed = getComputedStyle(element)
    return element.closest('[dir="rtl"]') ? computed.marginRight : computed.marginLeft
  }

  /** `node` rendered once under each direction. */
  const renderBoth = (node: (id: string) => ReactNode) =>
    renderInPage(
      <>
        <Direction dir="ltr">{node('ltr')}</Direction>
        <Direction dir="rtl">{node('rtl')}</Direction>
      </>
    )

  it('lets the style prop beat the own plain property and the own :hover rule, also while hovered', async () => {
    const sheet = StyleSheet.create({ outside: { marginLeft: 9 } })
    const Button = styled('button', { name: 'Shift' })({
      marginLeft: 1,
      '&:hover': { marginLeft: 2 },
    })
    const page = renderBoth((id) => <Button data-testid={id} style={sheet.outside} />)
    for (const id of ['ltr', 'rtl']) {
      const element = page.find(id)
      expect(startMargin(element)).toBe('9px')
      await userEvent.hover(element)
      expect(startMargin(element)).toBe('9px')
    }
  })

  it('lets the props class beat the base class, and a base :hover win over a plain props property while hovered', async () => {
    const Card = styled('div', { name: 'Card' })<{ shift: number }>(
      { marginLeft: 1, height: 10, '&:hover': { marginLeft: 3 } },
      ({ shift }) => ({ marginLeft: shift })
    )
    const page = renderBoth((id) => <Card data-testid={id} shift={5} />)
    for (const id of ['ltr', 'rtl']) {
      const element = page.find(id)
      expect(element.className.split(' ').length).toBe(2)
      expect(startMargin(element)).toBe('5px')
      await userEvent.hover(element)
      expect(startMargin(element)).toBe('3px')
      await userEvent.unhover(element)
    }
  })

  it('keeps the order of two classes when the later one has nothing to flip, a flipped side or both do not', () => {
    const Card = styled('div', { name: 'Layered' })<{ base: string; over: string }>(
      ({ base }) => (base === 'side' ? { marginLeft: 8 } : { margin: 0 }),
      ({ over }) => (over === 'side' ? { marginLeft: 5 } : { margin: 0 })
    )
    const sheet = StyleSheet.create({ outside: { margin: 0 } })
    const Outer = styled('div', { name: 'Outer' })({ marginLeft: 8 })
    for (const [base, over, start] of [
      ['none', 'none', '0px'],
      ['none', 'side', '5px'],
      ['side', 'none', '0px'],
    ]) {
      const page = renderBoth((id) => (
        <Card data-testid={`${base}-${id}`} base={base} over={over} />
      ))
      expect(startMargin(page.find(`${base}-ltr`))).toBe(start)
      expect(startMargin(page.find(`${base}-rtl`))).toBe(start)
    }
    const page = renderBoth((id) => <Outer data-testid={id} style={sheet.outside} />)
    expect([startMargin(page.find('ltr')), startMargin(page.find('rtl'))]).toEqual(['0px', '0px'])
  })

  it('lets a later class with a symmetric value of the same property win over an earlier side', () => {
    const Card = styled('div', { name: 'Flat' })<{ isFlat: boolean }>(
      { margin: '0 0 0 8px' },
      ({ isFlat }) => (isFlat ? { margin: 0 } : {})
    )
    const page = renderBoth((id) => <Card data-testid={id} isFlat />)
    expect(startMargin(page.find('ltr'))).toBe('0px')
    expect(startMargin(page.find('rtl'))).toBe('0px')
  })
})

/** A longhand after a shorthand with nothing to flip, and after one that flips; and a shorthand after a flipped longhand. */
const Ordered = styled('div', { name: 'Ordered' })({ padding: 12, paddingTop: 4 })
const Merged = styled('div', { name: 'Merged' })(
  { borderStyle: 'solid', borderWidth: 1 },
  { borderTopWidth: 4 }
)
const Longhand = styled('div', { name: 'Longhand' })({ padding: '1px 2px 3px 4px', paddingTop: 9 })
const Shorthand = styled('div', { name: 'Shorthand' })({
  paddingTop: 9,
  padding: '1px 2px 3px 4px',
})
const Cleared = styled('div', { name: 'Cleared' })({ marginLeft: 8, margin: 0 })
const Logical = styled('div', { name: 'Logical' })({ marginLeft: 8, marginInlineStart: 2 })

/** The values of `properties` that `element` computes to. */
function read(element: Element, ...properties: (keyof CSSStyleDeclaration)[]) {
  const computed = getComputedStyle(element)
  return properties.map((property) => computed[property])
}

const PADDING = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const

describe('the order of the declarations of one class, in a real browser', () => {
  /** `Component` rendered under each direction. */
  const renderBoth = (Component: typeof Ordered) => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Component data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <Component data-testid="rtl" />
        </Direction>
      </>
    )
    return [page.find('ltr'), page.find('rtl')]
  }

  it('lets a longhand win over an earlier shorthand with nothing to flip, also across a merged list', () => {
    for (const element of renderBoth(Ordered)) {
      expect(read(element, ...PADDING)).toEqual(['4px', '12px', '12px', '12px'])
    }
    for (const element of renderBoth(Merged)) {
      expect(read(element, 'borderTopWidth', 'borderLeftWidth')).toEqual(['4px', '1px'])
    }
  })

  it('lets a longhand win over an earlier flipped shorthand, and a later shorthand over a longhand', () => {
    const [ltr, rtlBox] = renderBoth(Longhand)
    expect(read(ltr, ...PADDING)).toEqual(['9px', '2px', '3px', '4px'])
    expect(read(rtlBox, ...PADDING)).toEqual(['9px', '4px', '3px', '2px'])
    const [later, laterRtl] = renderBoth(Shorthand)
    expect(read(later, ...PADDING)).toEqual(['1px', '2px', '3px', '4px'])
    expect(read(laterRtl, ...PADDING)).toEqual(['1px', '4px', '3px', '2px'])
  })

  it('lets a later shorthand with nothing to flip, or a logical property, win over a flipped side', () => {
    for (const element of renderBoth(Cleared)) {
      expect(read(element, 'marginLeft', 'marginRight')).toEqual(['0px', '0px'])
    }
    const [ltr, rtlBox] = renderBoth(Logical)
    expect(read(ltr, 'marginLeft', 'marginRight')).toEqual(['2px', '0px'])
    expect(read(rtlBox, 'marginRight', 'marginLeft')).toEqual(['2px', '0px'])
  })
})

// Before the test of the browser without :dir(): it removes the style elements of the page.
/** A rule of the app's own stylesheet, written after the engine's in the layer of the components, as an app that restyles a component writes it. */
function addAppRule(rule: string) {
  const element = document.createElement('style')
  element.textContent = `@layer dirs-components{${rule}}`
  document.head.appendChild(element)
}

describe('the direction rules add no specificity, in a real browser', () => {
  const Button = styled('button', { name: 'GroupButton' })({ borderRadius: 0 })
  const Group = styled('div', { name: 'ButtonGroup' })({
    '& > *:first-of-type': { borderStartStartRadius: '8px' },
  })
  const Card = styled('div', { name: 'AppCard' })({ marginLeft: 8 })

  it('lets a group round the corner that a button squared, as without the plugin', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Group>
            <Button data-testid="ltr" />
            <Button />
          </Group>
        </Direction>
        <Direction dir="rtl">
          <Group>
            <Button data-testid="rtl" />
            <Button />
          </Group>
        </Direction>
      </>
    )
    const ltrStyle = getComputedStyle(page.find('ltr'))
    const rtlStyle = getComputedStyle(page.find('rtl'))
    // The start of the line is the left in left to right and the right in right to left.
    expect([ltrStyle.borderTopLeftRadius, ltrStyle.borderTopRightRadius]).toEqual(['8px', '0px'])
    expect([rtlStyle.borderTopRightRadius, rtlStyle.borderTopLeftRadius]).toEqual(['8px', '0px'])
  })

  it('lets a rule of the app with one class win over a style of a component, in both directions', () => {
    const page = renderInPage(
      <>
        <Direction dir="ltr">
          <Card className="compact" data-testid="ltr" />
        </Direction>
        <Direction dir="rtl">
          <Card className="compact" data-testid="rtl" />
        </Direction>
      </>
    )
    addAppRule('.compact{margin-left:0;margin-right:0}')
    for (const id of ['ltr', 'rtl']) {
      const style = getComputedStyle(page.find(id))
      expect([id, style.marginLeft, style.marginRight]).toEqual([id, '0px', '0px'])
    }
  })
})

describe('a browser without :dir(), in a real browser', () => {
  it('gets the left-to-right box from the fallback rule, whatever the direction', () => {
    const page = renderInPage(
      <Direction dir="rtl">
        <Frame data-testid="frame">
          <Box data-testid="box" />
        </Frame>
        <Longhand data-testid="longhand" />
      </Direction>
    )
    const box = page.find('box')
    const boxClass = box.className
    const rules = [...document.querySelectorAll('style')].flatMap((element) =>
      [...(element.sheet?.cssRules ?? [])].map((rule) => rule.cssText)
    )
    const fallback = '@supports not selector(:dir(ltr))'
    expect(rules.some((rule) => rule.includes(fallback))).toBe(true)
    // What such a browser keeps: the rules with no :dir(), and the fallback, whose condition holds there.
    const kept = rules.flatMap((rule) => {
      if (rule.includes(fallback)) return [rule.replace(fallback, '@supports (display: block)')]
      return rule.includes(':dir(') ? [] : [rule]
    })
    for (const element of document.querySelectorAll('style')) element.remove()
    const simulated = document.createElement('style')
    simulated.textContent = kept.join(' ')
    document.head.appendChild(simulated)
    expect(box.className).toBe(boxClass)
    expect(readOffsets(page.find('frame'), box).fromLeft).toBe(22)
    expect(getComputedStyle(box).marginLeft).toBe('7px')
    expect(getComputedStyle(box).borderLeftWidth).toBe('4px')
    expect(read(page.find('longhand'), ...PADDING)).toEqual(['9px', '2px', '3px', '4px'])
  })
})
