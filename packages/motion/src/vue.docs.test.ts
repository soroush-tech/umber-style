// @vitest-environment jsdom
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { createCache } from '@umber-style/core'
import { CacheProvider, styled } from '@umber-style/vue'
import { startManualClock, type ManualClock } from './frame'
import { useInView, useMotionValue, useSpringValue, useToggle } from './vue'
import { on } from './trigger'

// The example of docs/motion.md#react-and-vue. The region is copied into the page as it is.

let clock: ManualClock

beforeEach(() => {
  clock = startManualClock()
})

afterEach(() => {
  clock.stop()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

class FakeObserver {
  static last: FakeObserver | undefined
  constructor(readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    FakeObserver.last = this
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('the example of motion/vue', () => {
  it('moves a bar with a spring, flips a toggle and reads whether it is in view, with no style attribute', async () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    // region: vue
    const Card = styled('section', { name: 'Card' })({
      ...on('toggle', { opacity: 0.6 }, { duration: 200 }),
    })
    const Bar = styled('div', { name: 'Bar' })({ height: 4, transformOrigin: 'left' })

    const Meter = defineComponent({
      setup() {
        const root = ref<Element | null>(null)
        const isInView = useInView(root, { amount: 0.5 })
        const [, toggle, props] = useToggle()
        const target = useMotionValue(0)
        const eased = useSpringValue(target, { stiffness: 220, damping: 26, mass: 1 })
        return () =>
          h('div', { ref: root }, [
            h(Card, { ...props.value }, () => [
              h(Bar, { style: { transform: `scaleX(${eased})` } }),
              h('button', { onClick: () => target.set(target.get() === 0 ? 1 : 0) }, 'move'),
              h('button', { onClick: toggle }, isInView.value ? 'in view' : 'out of view'),
            ]),
          ])
      },
    })
    // endregion: vue
    const cache = createCache({ prefix: 'vd1' })
    const container = document.createElement('div')
    document.body.append(container)
    createApp({ setup: () => () => h(CacheProvider, { value: cache }, () => h(Meter)) }).mount(
      container
    )
    await nextTick()
    const section = container.querySelector('section')!
    const [move, flip] = [...container.querySelectorAll('button')]
    expect(flip.textContent).toBe('out of view')
    FakeObserver.last!.callback([
      { target: container.querySelector('div')!, isIntersecting: true, intersectionRatio: 1 },
    ])
    await Promise.resolve()
    expect(flip.textContent).toBe('in view')
    flip.click()
    await Promise.resolve()
    expect(section.getAttribute('data-on')).toBe('')
    move.click()
    for (let frames = 0; frames < 80; frames++) clock.advance(16)
    const declared = [
      ...(document.head.querySelector<HTMLStyleElement>('style[data-style="vd1-values"]')?.sheet
        ?.cssRules ?? []),
    ]
      .map((rule) => rule.cssText.replaceAll(/\s+/g, ''))
      .join('')
    expect(declared).toMatch(/--vd1-value-\w+:1;/)
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
    vi.unstubAllGlobals()
  })
})
