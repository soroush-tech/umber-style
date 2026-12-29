import type { Sheet } from '../cacheTypes'
import type { CachePlugin, PluginServerRule } from '../style'
import { createPluginCache, withPlugins } from './cache'
import { createMemorySheet } from './sheets'

const LAYERS = '@layer u-theme,u-global,u-components,u-overrides;'

afterEach(() => {
  document.head.innerHTML = ''
})

/** A style element that a server sent, at the end of the head. */
function addElement(text: string): HTMLStyleElement {
  const element = document.createElement('style')
  element.dataset.precedence = 'u'
  element.textContent = text
  document.head.append(element)
  return element
}

/** A plugin that keeps every declaration, with the members in `more`. */
function createPlugin(more: Partial<CachePlugin> = {}): CachePlugin {
  return { name: 'test', declaration: () => undefined, ...more }
}

/** A cache over a sheet of the page, and the rules that its plugin was given, a list for each element. */
function setup() {
  const taken: (readonly PluginServerRule[])[] = []
  const sheet: Sheet = { ...createMemorySheet(), document }
  const plugin = createPlugin({ takeServerRules: (rules) => void taken.push(rules) })
  createPluginCache({ prefix: 'u', sheet }, [plugin])
  return taken
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('takeServerRules of a plugin', () => {
  it('is given the rules of the components layer that the page has, in order, with the classes each names', () => {
    const rules = [
      '@layer u-components{.u-a{color:red;}}',
      '@layer u-components{@media (min-width: 1px){.u-card:hover .u-a{color:blue;}}}',
    ]
    addElement(
      [
        LAYERS,
        '@layer u-theme{.u-theme-1{--u-x:1px;}}',
        '@layer u-global{body{margin:0;}}',
        rules[0],
        '@layer u-overrides{.u-b{color:green;}}',
        '@keyframes u-k{0%{top:0;}}',
        rules[1],
        '.u-c{color:red;}',
      ].join('')
    )
    expect(setup()).toEqual([
      [
        { text: rules[0], classes: ['u-a'] },
        { text: rules[1], classes: ['u-card', 'u-a'] },
      ],
    ])
  })

  it('is given those of an element that arrives later, once it applies', async () => {
    const taken = setup()
    expect(taken).toEqual([])
    const text = '@layer u-components{.u-late{color:red;}}'
    const waiting = addElement(text)
    waiting.setAttribute('media', 'not all')
    await settle()
    expect(taken).toEqual([])
    // React takes the attribute away and moves the element.
    waiting.removeAttribute('media')
    document.head.append(waiting)
    await settle()
    expect(taken).toEqual([[{ text, classes: ['u-late'] }]])
  })

  it('is given nothing of an element that a content security policy refused: it has no sheet', () => {
    const element = addElement('@layer u-components{.u-a{color:red;}}')
    Object.defineProperty(element, 'sheet', { value: null })
    expect(setup()).toEqual([])
  })

  it('is called on each plugin that has it, before connect, with the sheet of the cache', () => {
    addElement('@layer u-components{.u-a{color:red;}}')
    const sheet: Sheet = { ...createMemorySheet(), document }
    const calls: unknown[] = []
    const createTaker = (name: string) =>
      createPlugin({
        connect: () => void calls.push(`${name} connect`),
        takeServerRules: (_rules, given) => void calls.push(name, given),
      })
    const plugins = [createPlugin(), createTaker('first'), createTaker('second')]
    createPluginCache({ prefix: 'u' }, [createPlugin({ createSheet: () => sheet }), ...plugins])
    expect(calls).toEqual(['first', sheet, 'second', sheet, 'first connect', 'second connect'])
    expect(calls[1]).toBe(sheet)
  })

  it('writes nothing for a plugin without it, and is not called for a cache given to the plugins', () => {
    addElement('@layer u-components{.u-a{color:red;}}')
    const sheet: Sheet = { ...createMemorySheet(), document }
    const takeServerRules = vi.fn()
    const given = createPluginCache({ prefix: 'u', sheet }, [createPlugin()])
    withPlugins(given, {}, [createPlugin({ takeServerRules })])
    expect(sheet.rules).toEqual([])
    expect(takeServerRules).not.toHaveBeenCalled()
  })
})
