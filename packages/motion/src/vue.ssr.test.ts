// @vitest-environment node
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createCache, createMemorySheet } from '@umber-style/core'
import { CacheProvider } from '@umber-style/vue'
import {
  useAnimate,
  useInView,
  useMotionValue,
  useSpringValue,
  useToggle,
  useTransformValue,
} from './vue'

describe('the composables of motion/vue on a server', () => {
  it('render with no document: the value is its first number, its rule is not declared, and nothing listens', async () => {
    expect(typeof document).toBe('undefined')
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'vs1', sheet })
    const Probe = defineComponent({
      setup() {
        const value = useMotionValue(25, { unit: '%' })
        const spring = useSpringValue(value, { stiffness: 100, damping: 10, mass: 1 })
        const doubled = useTransformValue(() => value.get() * 2)
        const isInView = useInView(ref(null))
        const [isOn, , props] = useToggle()
        const animate = useAnimate()
        return () =>
          h('p', {
            'data-value': String(value),
            'data-spring': String(spring),
            'data-doubled': String(doubled),
            'data-in-view': String(isInView.value),
            'data-on-state': String(isOn.value),
            'data-animate': typeof animate,
            ...props.value,
          })
      },
    })
    const html = await renderToString(
      createSSRApp(
        defineComponent({ setup: () => () => h(CacheProvider, { value: cache }, () => h(Probe)) })
      )
    )
    expect(html).toMatch(/data-value="var\(--vs1-value-\w+, 25%\)"/)
    expect(html).toMatch(/data-spring="var\(--vs1-value-\w+, 25\)"/)
    expect(html).toMatch(/data-doubled="var\(--vs1-value-\w+, 50\)"/)
    expect(html).toContain('data-in-view="false"')
    expect(html).toContain('data-on-state="false"')
    expect(html).toContain('data-animate="function"')
    expect(html).not.toContain(' style=')
    expect(sheet.rules.join('')).not.toContain('--vs1-value-')
  })
})
