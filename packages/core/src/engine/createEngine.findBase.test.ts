import { createCache } from '../cache'
import type { CachePlugin, PluginBase, PluginBaseRequest } from '../style'
import type { StyleInput, StylerOptions } from '../types'
import { createPluginEngine } from './createEngine'
import { type ConfiguredOptions, createConfiguredEngine } from './deferredStyle'

const theme = { palette: { primary: 'teal' }, breakpoints: { md: '600px' } }
type Theme = typeof theme

const readColor = vi.fn(({ theme: { palette } }: { theme: Theme }) => ({ color: palette.primary }))
const readSize = ({ size }: { size?: number }) => ({ padding: size })

/** A plugin that keeps every declaration, with the members in `more`. */
function createPlugin(more: Partial<CachePlugin> = {}): CachePlugin {
  return { name: 'test', declaration: () => undefined, ...more }
}

/** An engine whose plugin finds a base with `find`, and the requests it was asked with. */
function setup(
  find: (request: PluginBaseRequest) => PluginBase | undefined = () => undefined,
  options: Partial<ConfiguredOptions<Theme>> = {}
) {
  const findBase = vi.fn(find)
  const engine = createConfiguredEngine<Theme>({
    prefix: 'app',
    serverTheme: theme,
    plugins: [createPlugin(), createPlugin({ findBase })],
    ...options,
  })
  const createStyler = (styles: readonly unknown[], own: StylerOptions = {}, inherited = []) =>
    engine.createStyler(own, styles as StyleInput[], inherited)
  return { engine, findBase, createStyler }
}

beforeEach(() => {
  document.head.innerHTML = ''
  readColor.mockClear()
})

describe('findBase of a plugin', () => {
  it('gives a component with no function its class, once, and no style is read or written', () => {
    const read = vi.fn(() => 4)
    const style = {
      get padding() {
        return read()
      },
    }
    const { engine, findBase, createStyler } = setup(() => ({ baseClass: 'b', leading: 'a b' }))
    const styler = createStyler([style])
    expect(findBase).not.toHaveBeenCalled()
    expect(styler.getClassName({})).toBe('a b')
    expect(styler.getClassName({})).toBe('a b')
    expect(findBase).toHaveBeenCalledTimes(1)
    expect(read).not.toHaveBeenCalled()
    expect(engine.cache.extract().css).toBe('')
  })

  it('is asked once for each theme view, and the props class is the one without a plugin', () => {
    const styles = [{ top: 0 }, readColor, readSize, { left: 0 }]
    const plain = setup()
    const { engine, findBase, createStyler } = setup(({ makeBase }) => {
      const baseClass = makeBase(3)
      return { baseClass, leading: baseClass, propsFrom: 3 }
    })
    const styler = createStyler(styles, { name: 'Box' })
    const expected = plain.createStyler(styles, { name: 'Box' })
    const red = { ...theme, palette: { primary: 'red' }, breakpoints: { md: '1px' } }
    const views = [undefined, engine.createThemeView(red)]
    const plainViews = [undefined, plain.engine.createThemeView(red)]
    for (const [index, view] of views.entries()) {
      for (const size of [1, 2]) {
        expect(styler.getClassName({ size }, undefined, view)).toBe(
          expected.getClassName({ size }, undefined, plainViews[index])
        )
      }
    }
    expect(findBase.mock.calls.map(([{ view }]) => view)).toEqual([engine.refs, views[1]])
  })

  it('makes no props class when the props styles start at the end', () => {
    const { createStyler } = setup(({ styles }) => ({
      baseClass: 'b',
      leading: 'b',
      propsFrom: styles.length,
    }))
    expect(createStyler([readColor], { name: 'Box' }).getClassName({})).toBe('b')
  })

  it('leaves the class to the engine when it passes', () => {
    const { engine, findBase, createStyler } = setup()
    const plain = createPluginEngine<Theme>({ prefix: 'app' }, [createPlugin(), createPlugin()])
    plain.setTheme(theme)
    for (const styles of [[{ top: 0 }], [{ top: 0 }, readColor, readSize]]) {
      const className = createStyler(styles).getClassName({ size: 1 })
      expect(className).toBe(
        plain.createStyler({}, styles as StyleInput[]).getClassName({ size: 1 })
      )
    }
    expect(engine.cache.extract().css).toBe(plain.cache.extract().css)
    expect(findBase).toHaveBeenCalledTimes(2)
  })

  it('is asked in the order of the plugins, and the first answer is used', () => {
    const passes = vi.fn(() => undefined)
    const late = vi.fn()
    const { createStyler } = setup(undefined, {
      plugins: [
        createPlugin({ findBase: passes }),
        createPlugin({ findBase: () => ({ baseClass: 'b', leading: 'b' }) }),
        createPlugin({ findBase: late }),
      ],
    })
    expect(createStyler([{ top: 0 }]).getClassName({})).toBe('b')
    expect(passes).toHaveBeenCalledTimes(1)
    expect(late).not.toHaveBeenCalled()
  })

  it('is not asked with the development checks, nor for a list with a function that is not split', () => {
    const checked = setup(undefined, { hasDevChecks: true })
    checked.createStyler([{ top: 0 }]).getClassName({})
    checked.createStyler([readColor]).getClassName({})
    expect(checked.findBase).not.toHaveBeenCalled()
    const whole = setup(undefined, { hasBaseClass: false })
    whole.createStyler([readColor]).getClassName({})
    expect(whole.findBase).not.toHaveBeenCalled()
    whole.createStyler([{ top: 0 }]).getClassName({})
    expect(whole.findBase).toHaveBeenCalledTimes(1)
  })

  it('is asked in the cache of a provider too, with that cache', () => {
    const { engine, findBase } = setup()
    const other = engine.withCache(createCache({ prefix: 'other' }))
    other.createStyler({}, [{ top: 0 }]).getClassName({})
    expect(findBase.mock.calls[0][0].cache).toBe(other.cache)
  })
})

describe('the request of findBase', () => {
  /** What the plugin is asked with for a component, which has rendered with the theme view `view`. */
  function ask(
    styles: readonly unknown[],
    { own = {}, inherited = [], view }: { own?: object; inherited?: unknown[]; view?: Theme } = {}
  ) {
    const { engine, findBase, createStyler } = setup()
    createStyler(styles, own, inherited as never).getClassName(
      {},
      undefined,
      view && engine.createThemeView(view)
    )
    return { engine, request: findBase.mock.calls[0][0] }
  }

  it('has the options as they were given, with a key that the engine does not know, and the styles', () => {
    const key = Symbol('own')
    const own = { name: 'Box', [key]: 1 }
    const inherited = [{ left: 0 }]
    const style = { top: 0 }
    const { engine, request } = ask([style], { own, inherited })
    expect(request.options).toBe(own)
    expect(request.cache).toBe(engine.cache)
    expect(request.styles).toEqual([inherited[0], { label: 'box-root' }, style])
    expect(engine.cache.extract().css).not.toContain('own')
  })

  it('makes the classes that the engine makes, for the view', () => {
    const wide = { ...theme, palette: { primary: 'red' }, breakpoints: { md: '900px' } }
    const readWidth = ({ theme: { breakpoints } }: { theme: Theme }) => ({
      [`@media (min-width: ${breakpoints.md})`]: { margin: 2 },
    })
    const own = { name: 'Box' }
    const themed = ask([{ top: 0 }, readWidth, readSize], { own, view: wide })
    const base = themed.request.makeBase(3)
    expect(base).toMatch(/^app-box-root-/)
    expect(themed.engine.cache.getRules(base).join('')).toContain('900px')
    const inherited = [{ left: 0 }]
    const wrapper = ask([{ top: 0 }], { own, inherited })
    expect(wrapper.request.makeBase()).toBe(
      wrapper.engine.createStyler(own, [{ top: 0 }], inherited).getClassName({})
    )
    expect(wrapper.request.makeInherited()).toBe(wrapper.engine.css({ left: 0 }))
  })

  it('gives the references of the base theme for a view of the same contents alone', () => {
    const same = ask([readColor], { view: { ...theme, palette: { primary: 'red' } } })
    expect(same.request.readBaseRefs()).toBe(same.engine.refs)
    const other = ask([readColor], { view: { ...theme, breakpoints: { md: '900px' } } })
    expect(other.request.view).toBeDefined()
    expect(other.request.readBaseRefs()).toBeUndefined()
    const none = ask([{ top: 0 }])
    expect(none.request.view).toBeUndefined()
    expect(none.request.readBaseRefs()).toBeUndefined()
  })
})
