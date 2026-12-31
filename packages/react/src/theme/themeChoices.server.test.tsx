import { createEngine } from '@umber-style/core'
import { bindEngine } from '../style/createStyle.server'
import type { ProviderScopeProps } from './ProviderScope'
import type { CacheFunction } from '../server/serverContext'
import { resolveTree, type ResolvedElement, type ResolvedNode } from '../vitest.resolveTree'

const theme = { palette: { text: '#111111' } }
const themes = { light: theme, dark: { palette: { text: '#eeeeee' } } }

const requestCache: CacheFunction = (make) => {
  let value: ReturnType<typeof make> | undefined
  return () => (value ??= make())
}

/** The props of each reference to `ProviderScope`, in document order. */
function readScopes(nodes: readonly ResolvedNode[]): ProviderScopeProps[] {
  return nodes.flatMap((node) => {
    if (typeof node === 'string') return []
    const { type, props, children } = node as ResolvedElement
    const isScope = (type as unknown as { $$id?: string }).$$id === 'ProviderScope'
    return [...(isScope ? [props as unknown as ProviderScopeProps] : []), ...readScopes(children)]
  })
}

describe('a server ThemeProvider with choices', () => {
  const choices = { 'umber-theme': 'dark' }
  const setup = () => bindEngine(createEngine(theme, { prefix: 'sc' }), requestCache)

  it('hands the choices of a set to the browser part, which decides', async () => {
    const { ThemeProvider } = setup()
    const [scope] = readScopes(
      await resolveTree(
        <ThemeProvider themes={themes} choices={choices}>
          <b />
        </ThemeProvider>
      )
    )
    expect(scope.choices).toEqual(choices)
  })

  it('sends none where it was given none', async () => {
    const { ThemeProvider } = setup()
    const [scope] = readScopes(
      await resolveTree(
        <ThemeProvider themes={themes}>
          <b />
        </ThemeProvider>
      )
    )
    expect(scope).not.toHaveProperty('choices')
  })
})
