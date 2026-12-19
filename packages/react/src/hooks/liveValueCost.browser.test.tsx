// A probe, not a test of behaviour: what a write of a changing value costs a browser on a page of 1,000,
// 5,000 and 12,000 elements (GitHub #230). It runs only with `VITE_PROBE_230=1`, so a normal
// `pnpm test:browser` skips it; the numbers are printed as a table and gate nothing - the only
// assertions are that a write was seen by the computed style.
//   A, B, E  one write, then a forced read of the computed style of the element, 200 times: ms per write
//   D        a progress-like component re-rendered with a new value, 10 and 60 times a second
// Run (from packages/react): VITE_PROBE_230=1 pnpm exec vitest run --config vitest.browser.config.ts liveValueCost --silent=false
import { useLayoutEffect, type ReactNode, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { createStyle } from '../style/createStyle'

const isOn = Boolean(
  (import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_PROBE_230
)

const SIZES = [1000, 5000, 12000]
const RUNS = 3
const WRITES = 200
const WARMUP = 30

/** The median of `numbers`. */
function median(numbers: number[]) {
  const sorted = [...numbers].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/** "median (min - max)" of `numbers`, in ms with three decimals. */
function spread(numbers: number[]) {
  const sorted = [...numbers].sort((a, b) => a - b)
  return `${median(numbers).toFixed(3)} (${sorted[0].toFixed(3)} - ${sorted[sorted.length - 1].toFixed(3)})`
}

/** A page of `count` elements in 10-child rows, 500 class rules in a sheet, and one bar in the middle. */
function buildPage(count: number) {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  const page = document.createElement('style')
  let text = '.bar{display:block;width:100px;height:8px;background:#888}'
  for (let rule = 0; rule < 500; rule += 1) {
    text += `.k${rule}{padding:${rule % 7}px;margin:${rule % 3}px;border:${rule % 2}px solid #ccc}`
  }
  page.textContent = text
  document.head.appendChild(page)
  const fragment = document.createDocumentFragment()
  let row: HTMLElement | undefined
  for (let index = 0; index < count; index += 1) {
    if (index % 10 === 0) {
      row = document.createElement('div')
      fragment.appendChild(row)
    }
    const cell = document.createElement('span')
    cell.className = `k${index % 500}`
    cell.textContent = 'x'
    row?.appendChild(cell)
  }
  const bar = document.createElement('div')
  bar.className = 'bar'
  document.body.append(fragment)
  document.body.insertBefore(bar, document.body.children[Math.floor(count / 20)])
  return { bar, page }
}

/** A rule `selector{}` appended to `page`'s sheet, whose declarations the writes change in place. */
function addRule(page: HTMLStyleElement, selector: string) {
  const sheet = page.sheet as CSSStyleSheet
  return sheet.cssRules[sheet.insertRule(`${selector}{}`, sheet.cssRules.length)] as CSSStyleRule
}

let names = 0
/** A fresh custom property name, registered when `inherits` is given: a name can be registered once. */
function variable(registration?: { syntax: string; inherits: boolean; initialValue: string }) {
  names += 1
  const name = `--probe-${names}`
  if (registration) CSS.registerProperty({ name, ...registration })
  return name
}

/** What a variant is: how it sets the page up and how it writes the i-th value. */
interface Variant {
  readonly name: string
  readonly set: (bar: HTMLElement, page: HTMLStyleElement) => (index: number) => void
}

const number = (index: number) => 0.3 + (index % 50) / 100
const NUMBER = { syntax: '<number>', initialValue: '1' }

const variants: Variant[] = [
  {
    name: 'engine live value: useStyleValue read by a styled element (written on the element)',
    set: (bar) => {
      const style = createStyle({}, { prefix: 'p' })
      const Bar = style.styled('div', { name: 'Bar' })({ width: 100, height: 8 })
      let set: (value: number) => void = () => undefined
      function Thumb() {
        const [opacity, setOpacity] = style.useStyleValue(1)
        set = setOpacity as (value: number) => void
        return <Bar data-probe style={{ opacity }} />
      }
      const host = document.createElement('div')
      bar.replaceWith(host)
      flushSync(() => createRoot(host).render(<Thumb />))
      return (index) => set(number(index))
    },
  },
  {
    name: 'engine live value: useStyleValue read by a styled component over a component that forwards its ref (written on the element)',
    set: (bar) => {
      const style = createStyle({}, { prefix: 'r' })
      const Base = ({ className, ref }: { className?: string; ref?: Ref<HTMLDivElement> }) => (
        <div data-probe className={className} ref={ref} />
      )
      const Bar = style.styled(Base)({ width: 100, height: 8 })
      let set: (value: number) => void = () => undefined
      function Thumb() {
        const [opacity, setOpacity] = style.useStyleValue(1)
        set = setOpacity as (value: number) => void
        return <Bar style={{ opacity }} />
      }
      const host = document.createElement('div')
      bar.replaceWith(host)
      flushSync(() => createRoot(host).render(<Thumb />))
      return (index) => set(number(index))
    },
  },
  {
    name: 'engine live value: useStyleValue read by css() on a plain element (:root rule)',
    set: (bar) => {
      const style = createStyle({}, { prefix: 'q' })
      let set: (value: number) => void = () => undefined
      function Thumb() {
        const [opacity, setOpacity] = style.useStyleValue(1)
        set = setOpacity as (value: number) => void
        return (
          <div data-probe className={style.css({ width: 100, height: 8, opacity }).className} />
        )
      }
      const host = document.createElement('div')
      bar.replaceWith(host)
      flushSync(() => createRoot(host).render(<Thumb />))
      return (index) => set(number(index))
    },
  },
  {
    name: ':root rule, registered <number> inherits',
    set: (bar, page) => {
      const name = variable({ ...NUMBER, inherits: true })
      ;(page.sheet as CSSStyleSheet).insertRule(`.bar{opacity:var(${name})}`)
      const rule = addRule(page, ':root')
      return (index) => rule.style.setProperty(name, String(number(index)))
    },
  },
  {
    name: ":root rule, unregistered (what the engine's rule is, out of its layer)",
    set: (bar, page) => {
      const name = variable()
      ;(page.sheet as CSSStyleSheet).insertRule(`.bar{opacity:var(${name})}`)
      const rule = addRule(page, ':root')
      return (index) => rule.style.setProperty(name, String(number(index)))
    },
  },
  {
    name: "rule of the element's class, unregistered",
    set: (bar, page) => {
      const name = variable()
      ;(page.sheet as CSSStyleSheet).insertRule(`.bar{opacity:var(${name})}`)
      const rule = addRule(page, '.bar')
      return (index) => rule.style.setProperty(name, String(number(index)))
    },
  },
  {
    name: "rule of the element's class, registered <number> inherits:false",
    set: (bar, page) => {
      const name = variable({ ...NUMBER, inherits: false })
      ;(page.sheet as CSSStyleSheet).insertRule(`.bar{opacity:var(${name})}`)
      const rule = addRule(page, '.bar')
      return (index) => rule.style.setProperty(name, String(number(index)))
    },
  },
  {
    name: 'CSSOM live value on the element: bar.style.setProperty(--x), unregistered',
    set: (bar, page) => {
      const name = variable()
      ;(page.sheet as CSSStyleSheet).insertRule(`.bar{opacity:var(${name})}`)
      return (index) => bar.style.setProperty(name, String(number(index)))
    },
  },
  {
    name: 'CSSOM live value on the element, registered <number> inherits:false',
    set: (bar, page) => {
      const name = variable({ ...NUMBER, inherits: false })
      ;(page.sheet as CSSStyleSheet).insertRule(`.bar{opacity:var(${name})}`)
      return (index) => bar.style.setProperty(name, String(number(index)))
    },
  },
  {
    name: 'inline style: bar.style.opacity = value',
    set: (bar) => (index) => {
      bar.style.opacity = String(number(index))
    },
  },
  {
    name: 'no write (the forced read alone)',
    set: () => () => undefined,
  },
]

/** The element a variant writes to: the bar, or what replaced it (`data-probe`). */
const target = () =>
  (document.querySelector('[data-probe]') ?? document.querySelector('.bar')) as HTMLElement

/** ms per write of one run of `variant` on a fresh page of `count` elements. */
function measure(variant: Variant, count: number) {
  const { bar, page } = buildPage(count)
  const write = variant.set(bar, page)
  const element = target()
  const read = () => getComputedStyle(element).opacity
  for (let index = 0; index < WARMUP; index += 1) {
    write(index)
    read()
  }
  const start = performance.now()
  for (let index = 0; index < WRITES; index += 1) {
    write(index + WARMUP)
    read()
  }
  const elapsed = (performance.now() - start) / WRITES
  if (variant.name.startsWith('no write')) return elapsed
  expect(read()).toBe(String(number(WARMUP + WRITES - 1)))
  return elapsed
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The progress variants of D: what a component does with the `value` prop. */
function progressVariants() {
  const style = createStyle({}, { prefix: 'q' })
  const Bar = style.styled('div', { name: 'Fill' })({ height: 8, background: '#888' })
  function Live({ value }: { value: number }) {
    const [width, setWidth] = style.useStyleValue(0, 'px')
    useLayoutEffect(() => setWidth(value), [value, setWidth])
    return <Bar data-probe role="progressbar" aria-valuenow={value} style={{ width }} />
  }
  function Inline({ value }: { value: number }) {
    return (
      <div
        data-probe
        className="bar"
        role="progressbar"
        aria-valuenow={value}
        style={{ width: value }}
      />
    )
  }
  function Aria({ value }: { value: number }) {
    return <div data-probe className="bar" role="progressbar" aria-valuenow={value} />
  }
  return {
    'useStyleValue + aria-valuenow': Live,
    'inline style + aria-valuenow': Inline,
    'aria-valuenow only': Aria,
  } as Record<string, (props: { value: number }) => ReactNode>
}

/** ms per update of a progress component rendered again `UPDATES` times, `gap` ms apart. */
async function measureProgress(
  Progress: (props: { value: number }) => ReactNode,
  count: number,
  gap: number,
  updates: number
) {
  const { bar } = buildPage(count)
  const host = document.createElement('div')
  bar.replaceWith(host)
  const root = createRoot(host)
  flushSync(() => root.render(<Progress value={0} />))
  const element = target()
  const times: number[] = []
  for (let index = 1; index <= updates; index += 1) {
    await wait(gap)
    const start = performance.now()
    flushSync(() => root.render(<Progress value={index} />))
    void element.offsetWidth
    times.push(performance.now() - start)
  }
  flushSync(() => root.unmount())
  return median(times)
}

describe.skipIf(!isOn)('probe of #230: the cost of a live value on a large page', () => {
  it('A, B, E: ms per write and forced style read', () => {
    const rows: string[] = [
      '| variant | ' + SIZES.map((size) => `${size} el`).join(' | ') + ' |',
      '| --- |' + SIZES.map(() => ' ---: |').join(''),
    ]
    for (const variant of variants) {
      const cells = SIZES.map((count) => {
        const runs = Array.from({ length: RUNS }, () => measure(variant, count))
        return spread(runs)
      })
      rows.push(`| ${variant.name} | ${cells.join(' | ')} |`)
    }
    console.log(
      `PROBE230 A/B/E: ms per write (median of ${RUNS} runs, min - max)\n${rows.join('\n')}`
    )
  }, 600_000)

  it('D: ms per update of a progress component', async () => {
    const components = progressVariants()
    const rows = [
      '| component | rate | ' + SIZES.map((size) => `${size} el`).join(' | ') + ' |',
      '| --- | --- |' + SIZES.map(() => ' ---: |').join(''),
    ]
    for (const [name, Progress] of Object.entries(components)) {
      for (const [rate, gap, updates] of [
        ['10 per second', 100, 20],
        ['60 per second', 16, 60],
      ] as const) {
        const cells: string[] = []
        for (const count of SIZES) {
          const runs: number[] = []
          for (let run = 0; run < RUNS; run += 1)
            runs.push(await measureProgress(Progress, count, gap, updates))
          cells.push(spread(runs))
        }
        rows.push(`| ${name} | ${rate} | ${cells.join(' | ')} |`)
      }
    }
    console.log(
      `PROBE230 D: ms per update (median of the updates of a run; median of ${RUNS} runs, min - max)\n${rows.join('\n')}`
    )
  }, 600_000)
})
