import {
  createApp,
  createSSRApp,
  defineAsyncComponent,
  defineComponent,
  h,
  nextTick,
  onUpdated,
  shallowRef,
  Suspense,
  type Component,
  type VNode,
} from 'vue'
import * as Vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { ThemeChoices } from '@umber-style/core'
import { createStyle } from './createStyle'
import { useSelectTheme, useSwitchTheme } from './useSwitchTheme'
import { withChoices } from './vitest.choices'

// A part of the page that hydrates after its provider has mounted: the provider holds the stored theme by
// then. The part first renders the theme that the server rendered, so it agrees with the HTML, and then
// the current one.

// What the compiler writes for an `await` in `<script setup>`: exported, and not in the types.
const { withAsyncContext } = Vue as unknown as {
  withAsyncContext: (read: () => Promise<unknown>) => [Promise<unknown>, () => void]
}

const light = { name: 'light', palette: { text: '#111111' }, edge: '1px' }
const dark = { name: 'dark', palette: { text: '#eeeeee' }, edge: '1px' }
const themes = { light, dark }
const PAGE = 'umber-theme'
const PANEL = 'umber-theme:panel'

const apps: { unmount(): void }[] = []
const stored = new Map<string, string>()

beforeEach(() => {
  stored.clear()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => stored.set(key, value),
    getItem: (key: string) => stored.get(key) ?? null,
  })
})

afterEach(() => {
  for (const app of apps.splice(0)) app.unmount()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('data-theme')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A device that prefers dark. */
function preferDark() {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

type Gate = Promise<unknown> | undefined

/** How a part of the page comes late: each takes what it renders and what it waits for. */
const lateParts = {
  /** A lazy component: loaded, then hydrated. */
  lazy: (content: () => VNode, gate: Gate): Component => {
    const Part = defineComponent({ setup: () => content })
    // A server renderer and a loaded chunk have it at once; the browser's here waits for the gate.
    const Lazy = defineAsyncComponent(async () => {
      await gate
      return Part
    })
    return defineComponent({ setup: () => () => h(Lazy) })
  },
  /** An `async setup` under `Suspense`, with the component inside it that renders the content. */
  suspense: (content: () => VNode, gate: Gate): Component => {
    const Part = defineComponent({
      async setup() {
        await gate
        return content
      },
    })
    return defineComponent({ setup: () => () => h(Suspense, null, { default: () => h(Part) }) })
  },
}
const kinds = Object.keys(lateParts) as (keyof typeof lateParts)[]

let count = 0

function makeStyle() {
  count += 1
  return createStyle(light, { prefix: `late${count}` })
}
type Made = ReturnType<typeof makeStyle>

/** A component that writes what `useTheme()` reads into the markup. */
function createName({ useTheme }: Made) {
  return defineComponent({
    props: { at: { type: String, default: 'name' } },
    setup(props) {
      const theme = useTheme()
      return () => h('p', { id: props.at }, (theme.value as typeof light).name)
    },
  })
}

const read = (id = 'name') => document.getElementById(id)?.textContent

const documentOfTest = document

async function renderOnServer(page: Component): Promise<string> {
  vi.stubGlobal('document', undefined)
  try {
    return await renderToString(createSSRApp(page))
  } finally {
    vi.stubGlobal('document', documentOfTest)
  }
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/**
 * Renders the page of `build` as a server does, stores `kept`, and hydrates it, the late part waiting until
 * `resolve` is called. Gives what was said to the console and the server's elements.
 */
async function hydrate(build: (gate: Gate) => Component, kept: Record<string, string>) {
  const html = await renderOnServer(build(undefined))
  for (const [key, value] of Object.entries(kept)) stored.set(key, value)
  const host = document.body.appendChild(document.createElement('div'))
  host.innerHTML = html
  const nodes = [...host.querySelectorAll('[id]')]
  const problems: unknown[] = []
  vi.spyOn(console, 'error').mockImplementation((...said) => problems.push(said))
  vi.spyOn(console, 'warn').mockImplementation((...said) => problems.push(said))
  let open!: () => void
  const gate = new Promise<void>((resolve) => (open = resolve))
  const app = createSSRApp(build(gate))
  app.mount(host)
  apps.push(app)
  await settle()
  const resolve = async () => {
    open()
    await settle()
    await nextTick()
  }
  const areKept = () => nodes.every((node) => document.getElementById(node.id) === node)
  return { resolve, problems, areKept, nodes }
}

interface Setup {
  readonly choices?: ThemeChoices
  readonly pageDefault?: 'light' | 'system'
}

/** A page with its switch, and in it one late part that renders `content`. */
function pageOf(
  style: Made,
  kind: keyof typeof lateParts,
  content: () => VNode,
  { choices, pageDefault = 'light' }: Setup = {}
) {
  const { ThemeProvider } = style
  return (gate: Gate) => {
    const Late = lateParts[kind](content, gate)
    const page = defineComponent({
      setup: () => () =>
        h(
          ThemeProvider,
          { themes, defaultTheme: pageDefault, system: true },
          { default: () => [h(Late)] }
        ),
    })
    return withChoices(choices, page)
  }
}

describe.each(kinds)('a %s part that hydrates after the page', (kind) => {
  const darkStored = { [PAGE]: 'dark' }

  it.each<[string, ThemeChoices | undefined, Record<string, string>, string]>([
    ['a stored choice', undefined, darkStored, 'dark'],
    ['a stale choice of the request', { [PAGE]: 'light' }, darkStored, 'dark'],
    ['a right choice of the request', { [PAGE]: 'dark' }, darkStored, 'dark'],
    ['a choice of the request that is no longer stored', { [PAGE]: 'dark' }, {}, 'light'],
    ['nothing stored', undefined, {}, 'light'],
  ])('keeps the HTML of useTheme() with %s', async (_case, choices, kept, shown) => {
    const style = makeStyle()
    const Name = createName(style)
    const page = await hydrate(
      pageOf(style, kind, () => h(Name), { choices }),
      kept
    )
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
    expect(read()).toBe(shown)
  })

  it("keeps the HTML with 'system' on a dark device", async () => {
    preferDark()
    const style = makeStyle()
    const Name = createName(style)
    const page = await hydrate(
      pageOf(style, kind, () => h(Name), { pageDefault: 'system' }),
      {}
    )
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
    expect(read()).toBe('dark')
  })

  it('keeps the HTML after a further switch, and follows the switches after it', async () => {
    const style = makeStyle()
    const Name = createName(style)
    let choose!: (name: 'light' | 'dark') => void
    const Picker = defineComponent({
      setup() {
        choose = useSwitchTheme<typeof themes>()[1]
        return () => null
      },
    })
    const content = () => h(Name)
    const { ThemeProvider } = style
    const page = await hydrate((gate) => {
      const Late = lateParts[kind](content, gate)
      return defineComponent({
        setup: () => () =>
          h(ThemeProvider, { themes, defaultTheme: 'light' }, () => [h(Picker), h(Late)]),
      })
    }, darkStored)
    choose('light')
    await nextTick()
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
    expect(read()).toBe('light')
    choose('dark')
    await nextTick()
    expect(read()).toBe('dark')
  })

  it('keeps the HTML of the composables of the switch', async () => {
    const style = makeStyle()
    const Probe = defineComponent({
      setup() {
        const [name] = useSwitchTheme()
        const [current, , names] = useSelectTheme()
        return () => h('p', { id: 'name' }, `${name.value}/${current.value}/${names.value.join()}`)
      },
    })
    const page = await hydrate(
      pageOf(style, kind, () => h(Probe), { choices: { [PAGE]: 'light' } }),
      darkStored
    )
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
    expect(read()).toBe('dark/dark/light,dark,system')
  })

  it('keeps the HTML below a nested switch around it', async () => {
    const style = makeStyle()
    const { ThemeProvider, ThemeScope, useThemeClass } = style
    const Name = createName(style)
    const Class = defineComponent({
      setup() {
        const className = useThemeClass()
        return () => h('p', { id: 'class', class: className.value }, className.value)
      },
    })
    const content = () =>
      h('div', [
        h(Name),
        h(Class),
        h(ThemeScope, null, () => h('p', { id: 'scoped' }, 'scoped')),
        h(ThemeProvider, { theme: (above: typeof light) => ({ edge: above.name }) }, () =>
          h(Name, { at: 'below' })
        ),
      ])
    const page = await hydrate(
      (gate) => {
        const Late = lateParts[kind](content, gate)
        return defineComponent({
          setup: () => () =>
            h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
              h(ThemeProvider, { themes, defaultTheme: 'light', switchKey: 'panel' }, () =>
                h(ThemeProvider, { theme: (above: typeof light) => ({ edge: above.name }) }, () =>
                  h(Late)
                )
              )
            ),
        })
      },
      { [PANEL]: 'dark' }
    )
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
    expect([read(), read('below')]).toEqual(['dark', 'dark'])
  })

  it('keeps the attribute of a ThemeScope of a switch', async () => {
    const style = makeStyle()
    const { ThemeProvider, ThemeScope } = style
    const content = () => h('div', [h(ThemeScope, null, () => h('p', { id: 'scoped' }, 'scoped'))])
    const page = await hydrate(
      (gate) => {
        const Late = lateParts[kind](content, gate)
        return defineComponent({
          setup: () => () =>
            h(ThemeProvider, { themes, defaultTheme: 'light' }, () =>
              h(ThemeProvider, { themes, defaultTheme: 'light', switchKey: 'panel' }, () => h(Late))
            ),
        })
      },
      { [PANEL]: 'dark' }
    )
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
    expect(document.getElementById('scoped')?.parentElement?.getAttribute('data-theme')).toBe(
      'dark'
    )
  })

  it('keeps the HTML of a nested switch inside it', async () => {
    const style = makeStyle()
    const { ThemeProvider } = style
    const Name = createName(style)
    const content = () =>
      h('div', [
        h(Name),
        h(ThemeProvider, { themes, defaultTheme: 'light', switchKey: 'panel' }, () =>
          h(Name, { at: 'panel' })
        ),
      ])
    const page = await hydrate(pageOf(style, kind, content), {
      [PAGE]: 'dark',
      [PANEL]: 'dark',
    })
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
    expect([read(), read('panel')]).toEqual(['dark', 'dark'])
  })

  it('keeps the class of a function style under the outermost provider', async () => {
    const style = makeStyle()
    const Styled = style.styled('p')(({ theme }) => ({ borderWidth: theme.edge }))
    const page = await hydrate(
      pageOf(style, kind, () => h(Styled, { id: 'name' }, () => 'text')),
      { [PAGE]: 'dark' }
    )
    await page.resolve()
    expect(page.problems).toEqual([])
    expect(page.areKept()).toBe(true)
  })
})

it('keeps the HTML of an async setup that reads the theme after an await, as script setup does', async () => {
  const style = makeStyle()
  const { useTheme } = style
  const page = await hydrate(
    (gate) => {
      const Part = defineComponent({
        async setup() {
          const [promise, restore] = withAsyncContext(async () => await gate)
          await promise
          restore()
          const theme = useTheme()
          return () => h('p', { id: 'name' }, (theme.value as typeof light).name)
        },
      })
      const Late = defineComponent({
        setup: () => () => h(Suspense, null, { default: () => h(Part) }),
      })
      return pageOf(style, 'lazy', () => h(Late))(undefined)
    },
    { [PAGE]: 'dark' }
  )
  await page.resolve()
  expect(page.problems).toEqual([])
  expect(page.areKept()).toBe(true)
  expect(read()).toBe('dark')
})

it('reads the theme in a render function with no warning', async () => {
  const style = makeStyle()
  const { useTheme } = style
  const Name = () => h('p', { id: 'name' }, (useTheme().value as typeof light).name)
  const page = await hydrate(
    pageOf(style, 'lazy', () => h(Name), {}),
    {}
  )
  await page.resolve()
  expect(page.problems).toEqual([])
  expect(read()).toBe('light')
})

/** Counts the renders that something a component reads caused after its first. */
function createCounted({ useTheme }: Made) {
  const counts = { updates: 0, values: [] as string[] }
  const Counted = defineComponent({
    setup() {
      const theme = useTheme()
      onUpdated(() => (counts.updates += 1))
      return () => {
        const { name } = theme.value as typeof light
        if (typeof document !== 'undefined') counts.values.push(name)
        return h('p', { id: 'counted' }, name)
      }
    },
  })
  return { Counted, counts }
}

describe.each(kinds)('a component that the browser mounts later, as a %s part', (kind) => {
  it.each(['createSSRApp', 'createApp'])(
    'reads the current theme at once, under %s',
    async (make) => {
      const style = makeStyle()
      const { Counted, counts } = createCounted(style)
      const isShown = shallowRef(false)
      const Late = lateParts[kind](() => h(Counted), undefined)
      const Page = defineComponent({
        setup: () => () =>
          h(style.ThemeProvider, { themes, defaultTheme: 'light' }, () =>
            isShown.value ? h(Late) : h('span')
          ),
      })
      stored.set(PAGE, 'dark')
      const host = document.body.appendChild(document.createElement('div'))
      if (make === 'createSSRApp') host.innerHTML = await renderOnServer(Page)
      const app = make === 'createSSRApp' ? createSSRApp(Page) : createApp(Page)
      app.mount(host)
      apps.push(app)
      await nextTick()
      isShown.value = true
      await settle()
      await nextTick()
      expect(counts.values).toEqual(['dark'])
      expect(counts.updates).toBe(0)
    }
  )
})

it('renders a hydrating component of a page with no switch once', async () => {
  const style = makeStyle()
  const { Counted, counts } = createCounted(style)
  const page = await hydrate(
    () =>
      defineComponent({
        setup: () => () => h(style.ThemeProvider, { theme: light }, () => h(Counted)),
      }),
    {}
  )
  await page.resolve()
  expect(counts.values).toEqual(['light'])
  expect(counts.updates).toBe(0)
})

it('renders a hydrating component of a page with a switch once while nothing is stored', async () => {
  const style = makeStyle()
  const { Counted, counts } = createCounted(style)
  const page = await hydrate(
    () =>
      defineComponent({
        setup: () => () =>
          h(style.ThemeProvider, { themes, defaultTheme: 'light' }, () => h(Counted)),
      }),
    {}
  )
  await page.resolve()
  expect(counts.values).toEqual(['light'])
  expect(counts.updates).toBe(0)
})
