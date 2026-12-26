import { createConfiguredEngine, createPlanStamp } from '@umber-style/core/internal'
import { compiled, registerCompiled } from './runtime'

/** `text` as a CSS file that arrives now: the last style sheet of the head. */
function addFile(text: string): void {
  const link = document.createElement('style')
  link.textContent = text
  document.head.append(link)
}

function addElement(className: string): HTMLElement {
  const element = document.createElement('div')
  element.className = className
  document.body.append(element)
  return element
}

const BASE = { color: 'rgb(255, 0, 0)', padding: 4 }
const STYLES = [BASE, ({ color }: { color?: string }) => ({ color })]

/** The base of `STYLES` with the rules that a build writes for it, and the engine of the page. */
function setup(prefix: string) {
  const options = { prefix, serverTheme: {}, plugins: [compiled()] }
  const engine = createConfiguredEngine(options)
  // Another engine names the class, and what it wrote is taken away: this engine has written nothing.
  const base = createConfiguredEngine(options).css(BASE)
  document.adoptedStyleSheets = []
  const file = `${engine.cache.layerOrder}@layer ${prefix}-components{.${base}{color:rgb(255, 0, 0);padding:4px;}}`
  return { engine, base, file, styler: engine.createStyler({}, STYLES as never) }
}

afterEach(() => {
  document.adoptedStyleSheets = []
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

describe('the order of the CSS files and the adopted style sheet', () => {
  it('lets the props class win over a base class whose file arrives after it', () => {
    const { base, file, styler } = setup('late')
    registerCompiled([base], [], [])
    const className = styler.getClassName({ color: 'rgb(0, 128, 0)' })
    expect(className.split(' ')[0]).toBe(base)
    const element = addElement(className)
    // The class is registered, so nothing gives its padding until the file is there.
    expect(getComputedStyle(element).padding).toBe('0px')
    addFile(file)
    const { color, padding } = getComputedStyle(element)
    expect([color, padding]).toEqual(['rgb(0, 128, 0)', '4px'])
    expect(document.querySelectorAll('style[data-style]')).toHaveLength(0)
  })

  it('takes a held class out of the adopted style sheet when nothing holds it any more', async () => {
    const { styler } = setup('held')
    const { className, hold } = styler.getHeldClass({}, [{ margin: 7 }])
    const element = addElement(className)
    const release = hold?.()
    expect(getComputedStyle(element).marginTop).toBe('7px')
    release?.()
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(getComputedStyle(element).marginTop).toBe('0px')
  })

  // The rules of a server are in style elements, which a file that arrives later follows.
  describe('a file that arrives after the style element of a server', () => {
    let element: HTMLElement
    beforeEach(() => {
      const { base, file, styler } = setup('server')
      const className = styler.getClassName({ color: 'rgb(0, 128, 0)' })
      const [sheet] = document.adoptedStyleSheets
      const sent = [...sheet.cssRules].map(({ cssText }) => cssText).join('')
      document.adoptedStyleSheets = []
      addFile(sent)
      element = addElement(className)
      expect(className).toContain(base)
      expect(getComputedStyle(element).color).toBe('rgb(0, 128, 0)')
      addFile(file)
    })

    it.fails('KNOWN: beats the props class that the server sent', () => {
      expect(getComputedStyle(element).color).toBe('rgb(0, 128, 0)')
    })
  })
})

describe('a compiled component over a static one that is not compiled and has rendered', () => {
  const INNER = [
    { color: 'rgb(255, 0, 0)', padding: 4, '@media (min-width: 1px)': { margin: 3 } },
  ] as never
  const own = { color: 'rgb(0, 0, 255)', '@media (min-width: 1px)': { margin: 6 } }
  const readPadding = ({ padding }: { padding?: number }) => ({ padding })

  it.each([
    ['only props', [readPadding], 2, ['rgb(255, 0, 0)', '9px', '3px']],
    ['a style', [own], undefined, ['rgb(0, 0, 255)', '4px', '6px']],
    ['a style and props', [own, readPadding], 3, ['rgb(0, 0, 255)', '9px', '6px']],
  ])('has the styles of the wrapper, which adds %s', (_name, styles, propsFrom, expected) => {
    const options = {
      prefix: `over${styles.length}${propsFrom}`,
      serverTheme: {},
      plugins: [compiled()],
    }
    const wrap = (engine: ReturnType<typeof createConfiguredEngine>, more: object = {}) =>
      engine
        .createStyler({ name: 'Outer', ...more }, styles as never, INNER)
        .getClassName({ padding: 9 })
    const build = createConfiguredEngine(options)
    const names = wrap(build).split(' ')
    const leading = propsFrom === undefined ? names : names.slice(0, -1)
    const file = leading.flatMap((name) => build.cache.getRules(name)).join('')
    document.adoptedStyleSheets = []

    // The run time writes the class of the inner component, then the wrapper arrives with its file.
    const engine = createConfiguredEngine(options)
    const inner = engine.createStyler({ name: 'Inner' }, INNER).getClassName({})
    expect(engine.cache.getRules(inner)).not.toEqual([])
    registerCompiled(leading, [], [])
    addFile(engine.cache.layerOrder + file)
    const stamp = createPlanStamp(engine.cache)
    const className = wrap(engine, {
      knownPlan: { stamp, leading: leading.join(' '), propsFrom },
    })
    expect(className).toBe(names.join(' '))
    const { color, paddingTop, marginTop } = getComputedStyle(addElement(className))
    expect([color, paddingTop, marginTop]).toEqual(expected)
  })
})
