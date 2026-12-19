import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { createStyle } from './createStyle'
import type { StyleValueRef } from './types'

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

const readName = (value: unknown) => /var\((--[^,]+),/.exec(String(value))?.[1] as string

function mount(component: Parameters<typeof createApp>[0]) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const app = createApp(component)
  app.mount(container)
  return { app, container }
}

describe('a styled component of Vue that reads a live value', () => {
  it('has the variable written on its element after mount, and lets go of it when the component unmounts', () => {
    const style = createStyle({}, { prefix: 'ya' })
    const Box = style.styled('div')({ position: 'absolute' })
    let left: StyleValueRef | undefined
    const Slider = defineComponent({
      setup() {
        left = style.useStyleValue(10, 'px')
        return () => h(Box, { style: { left } })
      },
    })
    const { app, container } = mount(Slider)
    const element = container.firstElementChild as HTMLElement
    const name = readName(left)
    expect(element.style.getPropertyValue(name)).toBe('10px')
    ;(left as StyleValueRef).value = 20
    expect(element.style.getPropertyValue(name)).toBe('20px')
    expect(readRoot('ya', name)).toBe('10px')
    app.unmount()
    expect(element.style.getPropertyValue(name)).toBe('')
  })

  it('attaches to the values of a render and detaches from those of the one before, with a held class too', async () => {
    const style = createStyle({}, { prefix: 'yb' })
    const Box = style.styled('div')({ position: 'absolute' })
    const isFirst = ref(true)
    const seen: { first?: StyleValueRef; second?: StyleValueRef } = {}
    const Probe = defineComponent({
      setup() {
        seen.first = style.useStyleValue(1)
        seen.second = style.useStyleValue(2)
        return () => h(Box, { style: { left: isFirst.value ? seen.first : seen.second } })
      },
    })
    const { container } = mount(Probe)
    const element = container.firstElementChild as HTMLElement
    const [one, two] = [readName(seen.first), readName(seen.second)]
    expect([element.style.getPropertyValue(one), element.style.getPropertyValue(two)]).toEqual([
      '1',
      '',
    ])
    isFirst.value = false
    await nextTick()
    expect([element.style.getPropertyValue(one), element.style.getPropertyValue(two)]).toEqual([
      '',
      '2',
    ])
  })

  it('keeps a value that is in two renders in a row', async () => {
    const style = createStyle({}, { prefix: 'yc' })
    const Box = style.styled('div')({ position: 'absolute' })
    const count = ref(0)
    let left: StyleValueRef | undefined
    const Probe = defineComponent({
      setup() {
        left = style.useStyleValue(3)
        return () => h(Box, { style: { left }, 'data-count': count.value })
      },
    })
    const { container } = mount(Probe)
    count.value = 1
    await nextTick()
    const element = container.firstElementChild as HTMLElement
    expect(element.style.getPropertyValue(readName(left))).toBe('3')
  })

  /** Mounts `Wrapped`, a styled component of `inner`, with a live value in its style: the element it renders and the value. */
  function mountOver(prefix: string, inner: Parameters<typeof h>[0]) {
    const style = createStyle({}, { prefix })
    const Wrapped = style.styled(inner as never)({ position: 'absolute' })
    let left: StyleValueRef | undefined
    const Probe = defineComponent({
      setup() {
        left = style.useStyleValue(1)
        return () => h(Wrapped, { style: { left } })
      },
    })
    const { app, container } = mount(Probe)
    const name = readName(left)
    return {
      app,
      element: container.firstElementChild as HTMLElement,
      name,
      set: (next: number) => ((left as StyleValueRef).value = next),
    }
  }

  it('writes the variable on the root element of a component that carries the class, and leaves the rule on :root', () => {
    const Inner = defineComponent({
      setup:
        (_props, { attrs }) =>
        () =>
          h('span', attrs),
    })
    const { element, name, set } = mountOver('yd', Inner)
    set(6)
    expect(element.style.getPropertyValue(name)).toBe('6')
    expect(readRoot('yd', name)).toBe('1')
  })

  it('writes the variable on the element of a functional component that carries the class', () => {
    const Inner = (_props: object, { attrs }: { attrs: Record<string, unknown> }) =>
      h('span', attrs)
    const { element, name, set } = mountOver('yf', Inner)
    set(6)
    expect(element.style.getPropertyValue(name)).toBe('6')
    expect(readRoot('yf', name)).toBe('1')
  })

  it('roots the values of a component whose root element does not carry the class, or that has none', () => {
    const Dropping = defineComponent({
      inheritAttrs: false,
      setup: () => () => h('span'),
    })
    const first = mountOver('yg', Dropping)
    first.set(6)
    expect(first.element.style.getPropertyValue(first.name)).toBe('')
    expect(readRoot('yg', first.name)).toBe('6')
    first.app.unmount()
    const Empty = defineComponent({ inheritAttrs: false, setup: () => () => null })
    const second = mountOver('yh', Empty)
    second.set(7)
    expect(readRoot('yh', second.name)).toBe('7')
  })

  it('roots the values when what the component exposes is not an element that takes a style', () => {
    const Fake = defineComponent({
      setup(_props, { expose }) {
        expose({ nodeType: 1 })
        return () => h('span')
      },
    })
    const { name, set } = mountOver('yi', Fake)
    set(8)
    expect(readRoot('yi', name)).toBe('8')
  })

  it('keeps the rule on :root in step for a plain element that reads the value too', () => {
    const style = createStyle({}, { prefix: 'yj' })
    let left: StyleValueRef | undefined
    const Probe = defineComponent({
      setup() {
        left = style.useStyleValue(1)
        return () => h('p', { class: style.css({ top: left as StyleValueRef }).className })
      },
    })
    mount(Probe)
    ;(left as StyleValueRef).value = 6
    expect(readRoot('yj', readName(left))).toBe('6')
  })

  it('renders no ref for an element that reads nothing', () => {
    const style = createStyle({}, { prefix: 'ye' })
    const Box = style.styled('div')({ position: 'absolute' })
    const { container } = mount(defineComponent({ setup: () => () => h(Box) }))
    expect((container.firstElementChild as HTMLElement).hasAttribute('style')).toBe(false)
  })
})
