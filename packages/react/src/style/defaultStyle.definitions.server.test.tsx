import { createCache, createMemorySheet, px } from '@umber-style/core'
import { readThemedSource } from '@umber-style/core/internal'
import { createDefaultStyle } from './defaultStyle.server'
import { findAll, resolveTree } from '../vitest.resolveTree'
import { playScopes } from '../vitest.providerScope'

const light = {
  palette: { primary: '#0000ff', onPrimary: '#ffffff' },
  space: px(0, 4, 8) as unknown as number[],
}
const other = {
  palette: { primary: '#ff0000', onPrimary: '#000000' },
  space: px(0, 2, 4) as unknown as number[],
}

/** The options of a default style over a memory sheet. */
function options(prefix: string) {
  const sheet = createMemorySheet()
  return { sheet, cache: createCache({ hasLayers: false, prefix, sheet }), prefix }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('a module of server components that defines before configure', () => {
  it('defines components, sheets, css, keyframes, global styles and wrappers, then configures and renders', async () => {
    const style = createDefaultStyle()
    const Card = style.styled('div', { target: 'card' })`
      color: red;
    `
    const Dynamic = style.styled('p', { name: 'Dynamic' })(({ theme }) => ({
      color: theme.palette.primary,
    }))
    const Shorthand = style.styled.span({ margin: 0 })
    const Wrapper = style.styled(Card)({ padding: 4 })
    const Inside = style.styled.em({ [`${Card}:hover &`]: { color: 'blue' } })
    const themed = style.StyleSheet.create((theme) => ({ box: { color: theme.palette.onPrimary } }))
    const Handled = style.styled('strong')({ margin: 2 })
    const entry = style.css({ padding: 8 })
    const fade = style.keyframes({ from: { opacity: 0 } }, { label: 'fade' })
    const reset = style.globalStyles({ body: { animation: `${fade} 1s` } })
    const Probe = ({ theme }: { theme?: typeof light }) => <i>{theme?.palette.primary}</i>
    const WithTheme = style.withTheme(Probe)
    expect(readThemedSource(themed.box)?.key).toBe('box')

    // None of it bound the default style: configure still takes its options.
    const { sheet, ...settings } = options('late')
    style.configure({ ...settings, serverTheme: light })

    const tree = playScopes(
      await resolveTree(
        <>
          <Card />
          <Dynamic />
          <Shorthand />
          <Wrapper />
          <Inside />
          <Handled style={[themed.box, entry]} />
          <WithTheme />
          <style.Global styles={reset} />
        </>
      )
    )
    for (const tag of ['div', 'p', 'span', 'em', 'strong']) {
      expect(findAll(tree, tag)[0].props.className).toMatch(/late-/)
    }
    expect(findAll(tree, 'i')[0].children).toEqual([light.palette.primary])
    expect(sheet.rules.join('')).toContain('.card:hover .late-')
    expect(`${Card}`).toBe('.card')
  })

  it('has the statics other code reads, from the real component, once the style is bound', async () => {
    const style = createDefaultStyle()
    const Card = style.styled('div', { target: 'card' })({ color: 'red' })
    expect('_styles' in Card).toBe(true)
    style.configure(options('statics'))
    expect([Card._tag, Card._styles, Card._target]).toEqual(['div', [{ color: 'red' }], 'card'])
    const Plain = style.styled('div')({ color: 'red' })
    expect(`${Plain}`).toMatch(/^\.statics-/)
  })
})

describe('the statics of a definition, for server components', () => {
  it('never bind: a wrapper that copies them, and styled over it, leave configure open', () => {
    const style = createDefaultStyle()
    const Root = style.styled('div', { target: 'root' })({ color: 'red' })
    const Wrapper = Object.assign(() => null, {
      _styles: Root._styles,
      _tag: Root._tag,
      _shouldForwardProp: Root._shouldForwardProp,
      _target: Root._target,
      toString: () => String(Root),
    })
    const Over = style.styled(Wrapper as never)({ margin: 0 })
    const Further = style.styled(Over)({ padding: 0 })
    expect([Further._tag, Further._target, Further._styles]).toEqual([
      'div',
      'root',
      [{ color: 'red' }, { margin: 0 }, { padding: 0 }],
    ])
    // Nothing bound the default style, so configure still takes its options.
    expect(() => style.configure(options('never'))).not.toThrow()
  })
})

describe('configure once, for server components', () => {
  it('does nothing for the same options by value, and keeps the first options for other ones in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const style = createDefaultStyle()
    const first = options('once')
    style.configure({ prefix: 'once', cache: first.cache, serverTheme: light })
    style.configure({
      prefix: 'once',
      cache: createCache({ prefix: 'once' }),
      serverTheme: structuredClone(light),
    })
    style.getEngine()
    expect(() => style.configure({ prefix: 'once', serverTheme: other })).not.toThrow()
    expect(style.useTheme()).toBe(light)
  })

  it('replaces the options with a warning in development, and binds again so that components apply them', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    const Box = style.styled('div', { name: 'Box' })({ color: 'red' })
    style.configure({ ...options('hot-a'), serverTheme: light })
    expect(style.useTheme()).toBe(light)
    const first = playScopes(await resolveTree(<Box />))
    expect(findAll(first, 'div')[0].props.className).toMatch(/^hot-a-box-/)
    style.configure({ ...options('hot-b'), serverTheme: other })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(style.useTheme()).toBe(other)
    const second = playScopes(await resolveTree(<Box />))
    expect(findAll(second, 'div')[0].props.className).toMatch(/^hot-b-box-/)
  })
})

describe('serverTheme and theme in server components', () => {
  it('is what useTheme, readTheme and withTheme read', async () => {
    const style = createDefaultStyle()
    style.configure({ ...options('st-a'), serverTheme: light })
    expect(style.useTheme()).toBe(light)
    expect(style.readTheme()).toBe(light)
    const Probe = ({ theme }: { theme?: typeof light }) => <i>{theme?.palette.primary}</i>
    const WithTheme = style.withTheme(Probe)
    const tree = playScopes(await resolveTree(<WithTheme />))
    expect(findAll(tree, 'i')[0].children).toEqual([light.palette.primary])
  })

  it('still reads theme, its deprecated alias', () => {
    const style = createDefaultStyle()
    style.configure({ ...options('st-b'), theme: light })
    expect(style.useTheme()).toBe(light)
  })

  it('reads serverTheme when both are given, with a warning in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const style = createDefaultStyle()
    style.configure({ ...options('st-c'), serverTheme: light, theme: other })
    expect(style.useTheme()).toBe(light)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toMatch(/both serverTheme and theme/)
  })
})

describe('a late configure of server components', () => {
  it('names, in development, the code that used the default style first', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const style = createDefaultStyle()
    const sheet = style.StyleSheet.create({ box: { margin: 1 } })
    const readAtTop = () => sheet.box
    readAtTop()
    expect(() => style.configure({ prefix: 'late' })).toThrow(
      /first used here:[\s\S]*readAtTop[\s\S]*defaultStyle\.definitions\.server\.test\.tsx/
    )
  })
})
