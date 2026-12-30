import { createCache, createEngine, createLazyEngine } from '@umber-style/core'
import { bindEngine } from '../style/createStyle.server'
import { findAll, resolveTree } from '../vitest.resolveTree'
import type { CacheFunction } from '../server/serverContext'

const theme = { palette: { text: '#111111' }, breakpoints: { md: 768 } }

/** The slot of one request, which `React.cache` keeps inside a real server render only. */
const requestCache: CacheFunction = (make) => {
  let value: ReturnType<typeof make> | undefined
  return () => (value ??= make())
}

function setup() {
  const engine = createEngine(theme, { prefix: 'r', cache: createCache({ prefix: 'r' }) })
  return bindEngine(engine, requestCache)
}

/** `rule`, a rule of the global layer, as a server component writes it: in the sub-layer `server`. */
const inServerLayer = (rule: string) =>
  rule.replace(/^@layer r-global\{(.*)\}$/, '@layer r-global{@layer server{$1}}')

/** The id and the rules of a set of the engine, as the `Global` of a server component writes it. */
const asServerSet = ({ id, rules }: { id: string; rules: readonly string[] }) => ({
  id: `${id}-server`,
  rules: rules.map(inServerLayer),
})

/** The href and the text of each style element of `tree`. */
const readStyles = (tree: Awaited<ReturnType<typeof resolveTree>>) =>
  findAll(tree, 'style').map((element) => [element.props.href, element.children.join('')])

describe('Global in the server components build', () => {
  it('renders the global rules of a function of the theme that returns a css template', async () => {
    const { Global, css } = setup()
    const reset = (view: typeof theme) => css`
      html,
      body {
        color: ${view.palette.text};
      }
    `
    const tree = await resolveTree(<Global styles={[reset]} />)
    expect(readStyles(tree).map(([, text]) => text)).toEqual([
      '@layer r-theme,r-global,r-components,r-overrides;@layer r-global{@layer server{html,body{color:var(--r-palette-text);}}}',
    ])
  })

  it('puts each rule in the sub-layer server, an at-rule too, under an id of its own', async () => {
    const { Global, engine } = setup()
    const styles = { '@font-face': { fontFamily: 'f', src: 'url(f.woff2)' }, body: { margin: 0 } }
    const tree = await resolveTree(<Global styles={styles} />)
    const [client] = engine.resolveGlobal(styles)
    expect(client.rules.join('')).not.toContain('@layer server')
    expect(readStyles(tree)).toEqual([
      [
        `${client.id}-server`,
        `${engine.cache.layerOrder}@layer r-global{@layer server{@font-face{font-family:f;src:url(f.woff2);}}}@layer r-global{@layer server{body{margin:0;}}}`,
      ],
    ])
  })

  it('writes no layer, and keeps the id of the set, without layers', async () => {
    const engine = createEngine(theme, {
      prefix: 'r',
      cache: createCache({ prefix: 'r', hasLayers: false }),
    })
    const { Global } = bindEngine(engine, requestCache)
    const tree = await resolveTree(<Global styles={{ body: { margin: 0 } }} />)
    const [set] = engine.resolveGlobal({ body: { margin: 0 } })
    expect(readStyles(tree)).toEqual([[set.id, 'body{margin:0;}']])
  })

  it('renders the style elements of each set and of its animations, with the base theme whatever the provider gives', async () => {
    const { Global, ThemeProvider, keyframes, globalStyles, engine } = setup()
    const fade = keyframes({ from: { opacity: 0 } }, { label: 'fade' })
    const base = globalStyles((view) => ({
      [`@media (min-width: ${view.breakpoints.md}px)`]: {
        body: { color: view.palette.text, animation: `${fade} 1s` },
      },
    }))
    const tree = await resolveTree(
      <ThemeProvider theme={{ breakpoints: { md: 1024 } }} isRoot>
        <Global styles={[base, { html: { margin: 0 } }]} />
      </ThemeProvider>
    )
    const [set, other] = engine
      .resolveGlobal([base, { html: { margin: 0 } }], engine.createThemeView(theme))
      .map(asServerSet)
    const order = engine.cache.layerOrder
    expect(readStyles(tree)).toEqual([
      [fade, `@keyframes ${fade}{0%{opacity:0;}}`],
      [
        set.id,
        `${order}@layer r-global{@layer server{@media (min-width: 768px){body{color:var(--r-palette-text);animation:${fade} 1s;}}}}`,
      ],
      [other.id, `${order}@layer r-global{@layer server{html{margin:0;}}}`],
    ])
    expect(findAll(tree, 'style').map((element) => element.props.precedence)).toEqual([
      'r',
      'r',
      'r',
    ])
    // A server unmounts nothing: the rules stay in the cache.
    expect(engine.cache.extract().ids).toEqual(expect.arrayContaining([set.id, other.id]))
  })

  it('renders the client component that releases the sets in the browser after their elements, with the sets as data', async () => {
    const { Global, engine } = setup()
    const styles = [{ body: { margin: 0 } }, { body: {} }, { html: { color: 'red' } }]
    const tree = await resolveTree(<Global styles={styles} />)
    const [first, , third] = engine.resolveGlobal(styles).map(asServerSet)
    const last = tree.at(-1) as Exclude<(typeof tree)[number], string>
    expect(last.type).toEqual(expect.objectContaining({ $$id: 'GlobalRelease' }))
    expect(last.props).toEqual({
      prefix: 'r',
      sets: JSON.stringify([
        [first.id, first.rules],
        [third.id, third.rules],
      ]),
    })
    expect(tree.slice(0, -1).map((node) => (node as typeof last).type)).toEqual(['style', 'style'])
    // A server component's Global belongs to its page: an extraction of another page leaves it out.
    expect(engine.cache.extractPage([]).css).toBe('')
    expect(engine.cache.extractPage([], { carried: new Set([first.id]) }).css).toBe('')
  })

  it('renders no client component for styles with no rule', async () => {
    const { Global } = setup()
    expect(await resolveTree(<Global styles={{ body: {} }} />)).toEqual([])
  })

  it('renders the animation of a styled component in an element of its own, once for two classes', async () => {
    const { styled, keyframes } = setup()
    const pulse = keyframes({ '50%': { opacity: 0.4 } }, { label: 'pulse' })
    const Skeleton = styled('div', { name: 'Skeleton' })({
      animation: `${pulse} 1.5s ease-in-out infinite`,
    })
    const Bar = styled('i', { name: 'Bar' })({ animationName: pulse })
    const tree = await resolveTree(
      <>
        <Skeleton />
        <Bar />
      </>
    )
    const hrefs = findAll(tree, 'style').map((element) => element.props.href)
    expect(hrefs.filter((href) => href === pulse)).toHaveLength(2)
    expect(readStyles(tree)[0]).toEqual([pulse, `@keyframes ${pulse}{50%{opacity:0.4;}}`])
  })

  it('writes an object with no theme at all, and calls a function of the theme with an empty one', async () => {
    const style = bindEngine(createLazyEngine({ prefix: 'z' }), requestCache)
    const tree = await resolveTree(<style.Global styles={{ body: { margin: 0 } }} />)
    expect(readStyles(tree)).toEqual([
      [
        expect.stringMatching(/^z-global-/),
        `${style.cache.layerOrder}@layer z-global{@layer server{body{margin:0;}}}`,
      ],
    ])
    const seen: unknown[] = []
    await resolveTree(<style.Global styles={(view) => (seen.push(view), { body: {} })} />)
    expect(seen).toEqual([{}])
  })
})
