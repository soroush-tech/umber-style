import { at, createCache, createEngine, createLazyEngine } from '@umber-style/core'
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

  it('tells the cache the set of the first provider of the request, for the conditions compiled after', async () => {
    const engine = createEngine(theme, { prefix: 'ss' })
    const { ThemeProvider } = bindEngine(engine, requestCache)
    await resolveTree(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <b />
      </ThemeProvider>
    )
    engine.css({ ...at(engine.when('light'), { color: 'red' }) })
    expect(engine.cache.extract().css).toContain(
      ':where(:not([data-theme],[data-theme] *)){color:red;}'
    )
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

  it('has the attribute of the default name of a nested provider with a switch', async () => {
    const { ThemeProvider } = setup()
    const tree = await resolveTree(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <ThemeProvider
          themes={{ dark: brand }}
          defaultTheme="dark"
          switchKey="panel"
          attribute="data-mode"
        >
          <b />
        </ThemeProvider>
      </ThemeProvider>
    )
    const [, nested] = findScopes(tree)
    expect(propsOf(nested).theme?.attributes).toEqual({ 'data-mode': 'dark' })
    expect(propsOf(nested).given).toEqual(brand)
    expect(propsOf(nested).theme?.className).not.toContain('ss-scheme')
  })

  it('hands a provider with no defaultTheme to the browser part with the default open, and registers the implicit set', async () => {
    const engine = createEngine(theme, { prefix: 'ss' })
    const { ThemeProvider } = bindEngine(engine, requestCache)
    const register = vi.spyOn(engine, 'registerThemeSet')
    const tree = await resolveTree(
      <ThemeProvider themes={{ light, dark }}>
        <b />
      </ThemeProvider>
    )
    const { theme: described, given } = propsOf(findScopes(tree)[0])
    expect(described?.set?.settings.defaultTheme).toBeUndefined()
    expect(described?.set?.plains).toEqual({ light, dark })
    // The first name stands in for the default's theme, which the browser reads from the plains.
    expect(given).toEqual(light)
    // The server cannot tell an outermost provider from a follower: it registers what an outermost one is.
    expect(register).toHaveBeenCalledTimes(1)
    expect(register.mock.calls[0][0].defaultTheme).toBe('light')
  })

  it('does not replace a set that was given its default with one that was given none', async () => {
    // Each request has a memory of its own: `request` counts them.
    let request = 0
    const perRequest: CacheFunction = (make) => {
      const made = new Map<number, ReturnType<typeof make>>()
      return () => {
        const value = made.get(request) ?? make()
        made.set(request, value)
        return value
      }
    }
    const engine = createEngine(theme, { prefix: 'ss' })
    const { ThemeProvider } = bindEngine(engine, perRequest)
    const register = vi.spyOn(engine, 'registerThemeSet')
    await resolveTree(
      <ThemeProvider themes={{ light, dark }} defaultTheme="light">
        <b />
      </ThemeProvider>
    )
    request++
    await resolveTree(
      <ThemeProvider themes={{ light, dark }}>
        <b />
      </ThemeProvider>
    )
    expect(register).toHaveBeenCalledTimes(1)
  })

  it('throws for a provider with a switchKey and no defaultTheme', async () => {
    const { ThemeProvider } = setup()
    await expect(
      resolveTree(
        <ThemeProvider themes={{ light, dark }} switchKey="panel">
          <b />
        </ThemeProvider>
      )
    ).rejects.toThrow(/defaultTheme is required on a provider with a switchKey/)
  })

  it('hands the name of its theme prop to the browser part, which it controls', async () => {
    const { ThemeProvider } = setup()
    const [scope, plain] = [
      ...findScopes(
        await resolveTree(
          <ThemeProvider themes={{ light, dark }} defaultTheme="light" theme="dark">
            <b />
          </ThemeProvider>
        )
      ),
      ...findScopes(
        await resolveTree(
          <ThemeProvider themes={{ light, dark }} defaultTheme="light">
            <b />
          </ThemeProvider>
        )
      ),
    ]
    expect(propsOf(scope).controlled).toBe('dark')
    expect(propsOf(plain)).not.toHaveProperty('controlled')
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
    ['a theme object', { theme: light }, /it is the name to show/],
    ['isRoot', { isRoot: true }, /isRoot cannot be used/],
    ['colorScheme', { colorScheme: 'dark' }, /use colorSchemes/],
    ['a default that is no name', { defaultTheme: 'x' }, /defaultTheme must be/],
    ['a theme that is no name', { theme: 'x' }, /theme "x" must be/],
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
