import { type StyleInput, type StylerOptions } from '@umber-style/core'
import { createConfiguredEngine } from '@umber-style/core/internal'
import { compiled } from '../runtime'
import { createBaseExtractor } from './extractBase'

interface Props {
  size: string
  theme: { palette: { primary: string } }
}

const createEngine = (options: object = {}) =>
  createConfiguredEngine<object>({
    prefix: 'app',
    serverTheme: { palette: { primary: 'teal' } },
    plugins: [compiled()],
    ...options,
  })

/** The base of a component with `styles`, and the classes and rules the run time has for it with the props `props`. */
function extract(styles: unknown[], props: object, options: object = {}, own: StylerOptions = {}) {
  const engine = createEngine(options)
  const list = engine.createStyler(own, styles as StyleInput[]).styles
  const runTime = createEngine(options)
  const className = runTime
    .createStyler(own, styles as StyleInput[])
    .getClassName(props as Record<string, unknown>)
  return {
    base: createBaseExtractor(engine)(list),
    names: className.split(' '),
    cache: runTime.cache,
  }
}

const readsTheme = ({ theme }: Props) => ({ color: theme.palette.primary })
const readsProps = ({ size }: Props) => ({ margin: size.length })

describe('createBaseExtractor', () => {
  it('gives the class of a static component, with its label, and its rules byte for byte', () => {
    const styles = [{ padding: 4, '&:hover': { opacity: 0.5 } }]
    const { base, names, cache } = extract(styles, {}, {}, { name: 'Card' })
    expect(names[0]).toMatch(/^app-card-root-/)
    expect(base).toEqual({
      classes: names,
      keyframes: [],
      variables: [],
      css: cache.layerOrder + cache.getRules(names[0]).join(''),
    })
  })

  it('gives the base alone when a later style reads props, also when it throws without them', () => {
    const { base, names, cache } = extract([{ padding: 4 }, readsTheme, readsProps], { size: 'ab' })
    expect(names).toHaveLength(2)
    expect(base?.classes).toEqual([names[0]])
    expect(base?.css).toBe(cache.layerOrder + cache.getRules(names[0]).join(''))
    expect(base?.variables).toEqual(['--app-palette-primary'])
  })

  it('gives nothing when the first style reads props: its only class is no base', () => {
    const readsSize = ({ size }: Props) => ({ margin: size })
    const { base, names } = extract([readsSize, { padding: 4 }], {}, {}, { name: 'Box' })
    expect(names).toHaveLength(1)
    expect(base).toBeUndefined()
  })

  it('gives nothing for a component with functions when the style has no base class', () => {
    const { base } = extract([{ padding: 4 }, readsTheme], {}, { hasBaseClass: false })
    expect(base).toBeUndefined()
  })

  it('gives nothing for a component with no style, and leaves out a class name given as text', () => {
    expect(extract([], {}).base).toBeUndefined()
    const { base, names } = extract([['own', { padding: 4 }]], {})
    expect(names[0]).toBe('own')
    expect(base?.classes).toEqual([names[1]])
  })

  it('writes the animations before the classes, and finds the variables of both', () => {
    const engine = createEngine()
    const steps = { from: { color: 'var(--app-a)' }, to: { opacity: 1 } }
    const name = String(engine.keyframes(steps))
    const { base } = extract([{ animation: `${name} 1s`, color: 'var(--app-b)' }], {})
    expect(base?.keyframes).toEqual([name])
    expect(base?.variables).toEqual(['--app-a', '--app-b'])
    expect(base?.css).toMatch(
      new RegExp(`^@layer [^{]*;@keyframes ${name}{.*}}@layer app-components{`)
    )
  })

  it('throws what a style threw when that left no base', () => {
    const failing = () => {
      throw new Error('no window')
    }
    const engine = createEngine()
    expect(() => createBaseExtractor(engine)([failing])).toThrow('no window')
  })

  it('throws for an address that a CSS file would change, and takes one it would not', () => {
    const extractImage = (backgroundImage: string) => () => extract([{ backgroundImage }], {}).base
    for (const image of [
      'url(a.png)',
      'url("/a.png")',
      "url( './a.png')",
      'image-set("a.png" 1x)',
    ]) {
      expect(extractImage(image)).toThrow('url() or image-set()')
    }
    for (const image of ['url(data:image/png;base64,AA)', 'url("https://a.b/c.png")', 'url(#a)']) {
      expect(extractImage(image)()).toBeDefined()
    }
  })
})
