// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { createCache, createMemorySheet } from '@umber-style/core'
import { CacheProvider } from '@umber-style/react'
import {
  useAnimate,
  useInView,
  useMotionValue,
  useSpringValue,
  useToggle,
  useTransformValue,
} from './react'

describe('the hooks of motion/react on a server', () => {
  it('render with no document: the value is its first number, its rule is not declared, and nothing listens', () => {
    expect(typeof document).toBe('undefined')
    const sheet = createMemorySheet()
    const cache = createCache({ prefix: 'rs1', sheet })
    function Probe() {
      const value = useMotionValue(25, { unit: '%' })
      const spring = useSpringValue(value, { stiffness: 100, damping: 10, mass: 1 })
      const doubled = useTransformValue(() => value.get() * 2)
      const isInView = useInView({ current: null })
      const [isOn, , props] = useToggle()
      const animate = useAnimate()
      return (
        <p
          data-value={String(value)}
          data-spring={String(spring)}
          data-doubled={String(doubled)}
          data-in-view={String(isInView)}
          data-on-state={String(isOn)}
          data-animate={typeof animate}
          {...props}
        />
      )
    }
    const html = renderToString(
      <CacheProvider value={cache}>
        <Probe />
      </CacheProvider>
    )
    expect(html).toMatch(/data-value="var\(--rs1-value-\w+, 25%\)"/)
    expect(html).toMatch(/data-spring="var\(--rs1-value-\w+, 25\)"/)
    expect(html).toMatch(/data-doubled="var\(--rs1-value-\w+, 50\)"/)
    expect(html).toContain('data-in-view="false"')
    expect(html).toContain('data-on-state="false"')
    expect(html).toContain('data-animate="function"')
    expect(html).not.toContain(' style=')
    expect(sheet.rules.join('')).not.toContain('--rs1-value-')
  })

  it('names the variables of two values of a component differently, and the same on every render', () => {
    const cache = createCache({ prefix: 'rs2', sheet: createMemorySheet() })
    function Probe() {
      const first = useMotionValue(1)
      const second = useMotionValue(1)
      return <p data-names={`${first} ${second}`} />
    }
    const render = () =>
      renderToString(
        <CacheProvider value={cache}>
          <Probe />
        </CacheProvider>
      )
    const [first, second] = /data-names="var\((--rs2-value-\w+), 1\) var\((--rs2-value-\w+), 1\)"/
      .exec(render())!
      .slice(1)
    expect(first).not.toBe(second)
    expect(render()).toContain(`${first}, 1) var(${second}`)
  })
})
