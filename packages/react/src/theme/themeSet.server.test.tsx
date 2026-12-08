import { createCache, createEngine, createLazyEngine } from '@umber-style/core'
import { bindEngine } from '../style/createStyle.server'
import type { ProviderScopeProps } from './ProviderScope'
import type { CacheFunction } from '../server/serverContext'
import {
  findAll,
  resolveTree,
  type ResolvedElement,
  type ResolvedNode,
} from '../vitest.resolveTree'
import { playScopes } from '../vitest.providerScope'

const theme = { palette: { primary: '#0000ff', text: '#111111' } }
const light = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const brand = { palette: { primary: '#ff0000' } }

const requestCache: CacheFunction = (make) => {
  let value: ReturnType<typeof make> | undefined
  return () => (value ??= make())
}

function setup() {
  const engine = createEngine(theme, { prefix: 'ss' })
  return bindEngine(engine, requestCache)
}

/** The elements of the reference to `ProviderScope`, in document order. */
function findScopes(nodes: readonly ResolvedNode[]): ResolvedElement[] {
  return nodes.flatMap((node) =>
    typeof node === 'string'
      ? []
      : [
          ...((node.type as unknown as { $$id?: string }).$$id === 'ProviderScope' ? [node] : []),
          ...findScopes(node.children),
        ]
  )
}

const propsOf = (node: ResolvedElement) => node.props as unknown as ProviderScopeProps

afterEach(() => vi.restoreAllMocks())

describe('a server ThemeProvider with themes', () => {
  it('hands the whole set to the browser part as plain data, with ids named by it', async () => {
    const { ThemeProvider } = setup()
    const tree = await resolveTree(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light" colorSchemes={{ dark: 'dark' }}>
        <b />
      </ThemeProvider>
    )
    const [scope] = findScopes(tree)
    const { given, theme: described } = propsOf(scope)
    expect(given).toEqual(light)
    expect(described?.set?.plains).toEqual({ light, dark })
    expect(described?.set?.settings).toMatchObject({
      names: ['light', 'dark'],
      defaultTheme: 'light',
    })
    expect(described?.rootId).toMatch(/^ss-root-/)
    expect(described?.classId).toMatch(/^ss-theme-/)
    expect(described?.attributes).toBeUndefined()
    expect(described?.isWhole).toBe(false)
    expect(described?.base?.theme).toEqual(theme)
  })

  it('sends the base theme whether or not it is the first provider of the request', async () => {
    const { ThemeProvider } = setup()
    const tree = await resolveTree(
      <ThemeProvider theme={theme}>
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    const [, second] = findScopes(tree)
    expect(propsOf(second).theme?.base?.theme).toEqual(theme)
  })

  it('has the attribute of a nested provider that stays on a name, and the properties once', async () => {
    const { ThemeProvider } = setup()
    const tree = await resolveTree(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider
          themes={{ dark: brand }}
          defaultTheme="dark"
          mode="dark"
          attribute="data-mode"
        >
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    const [, nested] = findScopes(tree)
    expect(propsOf(nested).theme?.attributes).toEqual({ 'data-mode': 'dark' })
    expect(propsOf(nested).given).toEqual(brand)
    expect(propsOf(nested).theme?.className).toContain('ss-scheme-dark')
  })

  it('plays as one style element for the root and a wrapper for the nested provider', async () => {
    const { ThemeProvider } = setup()
    const tree = playScopes(
      await resolveTree(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <ThemeProvider themes={{ light: brand }} defaultTheme="light">
            <b />
          </ThemeProvider>
        </ThemeProvider>
      )
    )
    const styles = findAll(tree, 'style')
    // The root, the nested class, and the scope class.
    expect(styles).toHaveLength(3)
    expect(styles[0].children[0]).toContain(
      ':root[data-theme="dark"],:host([data-theme="dark"]){--ss-palette-primary:#8888ff;--ss-palette-text:#111111;color-scheme:dark;}'
    )
    expect(styles[1].children[0]).toContain(':not([data-theme]){--ss-palette-primary:#ff0000;}')
    expect(findAll(tree, 'div')).toHaveLength(1)
  })

  it('sends the nonce of the cache with the set', async () => {
    const engine = createEngine(theme, {
      prefix: 'sn',
      cache: createCache({ prefix: 'sn', nonce: 'abc' }),
    })
    const { ThemeProvider } = bindEngine(engine, requestCache)
    const [scope] = findScopes(
      await resolveTree(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <b />
        </ThemeProvider>
      )
    )
    expect(propsOf(scope).theme?.nonce).toBe('abc')
  })

  it('has nothing to declare under a name where the style has no base theme', async () => {
    const { ThemeProvider } = bindEngine(
      createLazyEngine<typeof theme>({ prefix: 'sl' }),
      requestCache
    )
    const [scope] = findScopes(
      await resolveTree(
        <ThemeProvider themes={{ light, dark }} defaultTheme="light">
          <b />
        </ThemeProvider>
      )
    )
    expect(propsOf(scope).theme?.isWhole).toBe(true)
    expect(propsOf(scope).theme?.base).toBeUndefined()
  })

  it.each([
    ['theme', { theme: light }, /either theme or themes/],
    ['isRoot', { isRoot: true }, /isRoot cannot be used/],
    ['colorScheme', { colorScheme: 'dark' }, /use colorSchemes/],
    ['a default that is no name', { defaultTheme: 'x' }, /defaultTheme must be/],
    ['a mode that is no name', { mode: 'x' }, /mode "x" must be/],
  ])('throws a TypeError for %s', async (_, change, message) => {
    const { ThemeProvider } = setup()
    const props = { themes: { light, dark }, defaultTheme: 'light', ...change }
    await expect(
      resolveTree(
        <ThemeProvider {...(props as { themes: never; defaultTheme: never })}>x</ThemeProvider>
      )
    ).rejects.toThrow(message)
  })
})
