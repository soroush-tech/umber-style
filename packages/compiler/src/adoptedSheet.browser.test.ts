import { createConfiguredEngine } from '@umber-style/core/internal'
import { createPlanStamp } from './basePlan'
import { PLAN } from './knownBases'
import { compiled, registerCompiled } from './runtime'

/** `text` as a CSS file that arrives now: the last style sheet of the head. */
function addFile(text: string): void {
  const link = document.createElement('style')
  link.textContent = text
  document.head.append(link)
}

/** A style element as React sends it for the engine of `prefix`, not on the page yet. */
function createServerElement(prefix: string, text: string): HTMLStyleElement {
  const element = document.createElement('style')
  element.dataset.precedence = prefix
  element.textContent = text
  return element
}

/** The style element of a server at the end of the head. */
function addServerElement(prefix: string, text: string): void {
  document.head.append(createServerElement(prefix, text))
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

  describe('a file that arrives after the style elements of a server', () => {
    const PROPS = { color: 'rgb(0, 128, 0)' }
    const HOVERED = 'color:rgb(0, 0, 255);'

    /** What a server sends for one component with the props `PROPS`, and what starts the engine of the page. */
    function startOnServerPage(prefix: string) {
      const options = { prefix, serverTheme: {}, plugins: [compiled()] }
      // The engine of another page stands for the server: it gives the rules, and what it wrote goes.
      const server = createConfiguredEngine(options)
      const styler = server.createStyler({}, STYLES as never)
      const className = styler.getClassName(PROPS)
      const [base, props] = className.split(' ')
      document.adoptedStyleSheets = []
      const read = (name: string) => server.cache.layerOrder + server.cache.getRules(name).join('')
      return {
        base,
        className,
        baseText: read(base),
        propsText: read(props),
        start: () => createConfiguredEngine(options),
      }
    }

    const readColor = (element: HTMLElement) => getComputedStyle(element).color

    it('does not beat the props class that the server sent', () => {
      const { base, className, baseText, propsText, start } = startOnServerPage('server')
      addServerElement('server', baseText)
      addServerElement('server', propsText)
      const element = addElement(className)
      start()
      addFile(baseText)
      expect(readColor(element)).toBe(PROPS.color)
      // The lazy chunk registers its class, which takes the base out of the copy.
      registerCompiled([base], [], [])
      expect(readColor(element)).toBe(PROPS.color)
      const [copy] = document.adoptedStyleSheets
      expect([...copy.cssRules].map(({ cssText }) => cssText)).toEqual([
        expect.stringContaining(className.split(' ')[1]),
      ])
    })

    it('does not beat one that is streamed after the file', async () => {
      const { className, baseText, propsText, start } = startOnServerPage('streamed')
      start()
      addFile(baseText)
      // React puts a streamed element after the last one of its precedence, here in front of the file.
      document.head.prepend(createServerElement('streamed', baseText + propsText))
      const element = addElement(className)
      expect(readColor(element), 'before the copy').toBe('rgb(255, 0, 0)')
      await Promise.resolve()
      expect(readColor(element)).toBe(PROPS.color)
    })

    it('reads an element that waits for its boundary when React has moved it', async () => {
      const { className, baseText, propsText, start } = startOnServerPage('waiting')
      start()
      addFile(baseText)
      const waiting = createServerElement('waiting', baseText + propsText)
      waiting.media = 'not all'
      document.body.append(waiting)
      const element = addElement(className)
      await Promise.resolve()
      expect(document.adoptedStyleSheets).toEqual([])
      waiting.removeAttribute('media')
      document.head.prepend(waiting)
      await Promise.resolve()
      expect(readColor(element)).toBe(PROPS.color)
    })

    it('lets the class that the run time wrote win over a base that is streamed later', async () => {
      const { className, baseText, start } = startOnServerPage('order')
      const engine = start()
      engine.createStyler({}, STYLES as never).getClassName(PROPS)
      const element = addElement(className)
      addServerElement('order', baseText)
      await Promise.resolve()
      const [copy] = document.adoptedStyleSheets
      expect(copy.cssRules.length, 'the base is in the copy').toBeGreaterThan(0)
      expect(readColor(element)).toBe(PROPS.color)
    })

    it('keeps the conditions of a rule, and a stronger rule of the base over the props class', () => {
      const { propsText, className, baseText, start } = startOnServerPage('nested')
      const [base, props] = className.split(' ')
      const wrap = (text: string) => `@layer nested-components{${text}}`
      addServerElement(
        'nested',
        [
          baseText,
          wrap(`.${base}:where(div):not(.off){${HOVERED}}`),
          propsText,
          wrap(`@media (min-width: 1px){@supports (display: grid){.${props}{margin:3px;}}}`),
          wrap(`@container (min-width: 1px){.${props}{outline-offset:7px;}}`),
        ].join('')
      )
      addFile('.box{container-type:inline-size;}')
      const outer = addElement('box')
      const element = addElement(className)
      outer.append(element)
      start()
      addFile(`${baseText}${wrap(`.${base}{margin:9px;outline-offset:9px;}`)}`)
      const { color, marginTop, outlineOffset } = getComputedStyle(element)
      expect([color, marginTop, outlineOffset]).toEqual(['rgb(0, 0, 255)', '3px', '7px'])
    })

    it('leaves the rules of the other layers where the server put them', () => {
      const { className, baseText, propsText, start } = startOnServerPage('others')
      const others = [
        '@layer others-theme{.others-theme-1{--others-x:1px;}}',
        '@layer others-global{body{margin:0px;}}',
        '@layer others-overrides{.others-own{color:rgb(1, 1, 1);}}',
      ]
      addServerElement('others', baseText + others.join('') + propsText)
      start()
      const [copy, own] = document.adoptedStyleSheets
      expect([...copy.cssRules].map((rule) => (rule as CSSLayerBlockRule).name)).toEqual([
        'others-components',
        'others-components',
      ])
      expect(own.cssRules).toHaveLength(0)
      addFile(baseText)
      expect(readColor(addElement(`${className} others-own`))).toBe('rgb(1, 1, 1)')
    })

    it('takes a held class of the server off the page when nothing holds it any more', async () => {
      const { start } = startOnServerPage('taken')
      const extra = [{ margin: 7 }] as never
      const { className } = start()
        .createStyler({}, STYLES as never)
        .getHeldClass(PROPS, extra)
      const texts = document.adoptedStyleSheets.flatMap(({ cssRules }) =>
        [...cssRules].map(({ cssText }) => cssText)
      )
      document.adoptedStyleSheets = []
      addServerElement('taken', texts.join(''))
      const element = addElement(className)
      const engine = start()
      const { hold } = engine.createStyler({}, STYLES as never).getHeldClass(PROPS, extra)
      const release = hold?.()
      expect(getComputedStyle(element).marginTop).toBe('7px')
      release?.()
      await new Promise((resolve) => setTimeout(resolve, 10))
      expect(getComputedStyle(element).marginTop).toBe('0px')
      expect(readColor(element)).toBe(PROPS.color)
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
      [PLAN]: { stamp, leading: leading.join(' '), propsFrom },
    })
    expect(className).toBe(names.join(' '))
    const { color, paddingTop, marginTop } = getComputedStyle(addElement(className))
    expect([color, paddingTop, marginTop]).toEqual(expected)
  })
})
