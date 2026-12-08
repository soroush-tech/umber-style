// What the browser part of a provider of the server build renders, for the tests of the server build. There
// `ProviderScope` is a reference to a client component (see `vitest.clientReferences.ts`), which
// `resolveTree` leaves as an element with its props: this plays it from those props, with the functions
// of the real module, in a full render (every provider above is in the tree).
import { NonceStyles } from './server/NonceStyles'
import type * as Scope from './theme/ProviderScope'
import { resolveScopeSet } from './theme/resolveScopeSet'
import type { ResolvedElement, ResolvedNode } from './vitest.resolveTree'

const { createNestedSetStyles, createNestedStyles, createRootSetStyle, createRootStyle } =
  await vi.importActual<typeof Scope>('./theme/ProviderScope')

/** Whether `node` is the element of the reference to `ProviderScope`. */
const isScope = (node: ResolvedElement) =>
  (node.type as unknown as { $$id?: string }).$$id === 'ProviderScope'

/** The style elements, the wrapper and the children that each `ProviderScope` in `nodes` renders, with `above` the prefixes of the providers above. */
export function playScopes(
  nodes: readonly ResolvedNode[],
  above: ReadonlySet<string> = new Set(),
  inheritedDefault?: string
): ResolvedNode[] {
  return nodes.flatMap((node): ResolvedNode[] => {
    if (typeof node === 'string') return [node]
    if (!isScope(node)) {
      return [{ ...node, children: playScopes(node.children, above, inheritedDefault) }]
    }
    const props = node.props as unknown as Scope.ProviderScopeProps
    const { prefix } = props
    if (props.theme === undefined) {
      return playScopes(node.children, new Set([...above, prefix]), inheritedDefault)
    }
    const isNested = above.has(prefix) || (!props.theme.isWhole && props.theme.base === undefined)
    // A follower with no default of its own takes the one of the set above.
    const resolved = resolveScopeSet(props.theme, isNested ? inheritedDefault : undefined)
    const theme = resolved?.theme ?? props.theme
    const given = resolved?.given ?? props.given
    const set = resolved?.set
    const children = playScopes(
      node.children,
      new Set([...above, prefix]),
      set?.settings.defaultTheme ?? inheritedDefault
    )
    const root = set ? undefined : createRootStyle(prefix, given, theme)
    // The whole theme of each name of a nested switch is not known here: what it was given stands for it.
    const styles = set
      ? isNested
        ? createNestedSetStyles(prefix, theme, set, set.plains, [])
        : [createRootSetStyle(prefix, theme, set).style]
      : isNested
        ? createNestedStyles(prefix, given, theme)
        : root
          ? [root.style]
          : []
    // In inline mode the real component renders `NonceStyles` with the texts: here its reference, with them.
    const elements: ResolvedNode[] = theme.isInline
      ? [
          {
            type: NonceStyles as unknown as string,
            props: { prefix, texts: styles, nonce: theme.nonce },
            children: [],
          },
        ]
      : styles.map(({ href, text }): ResolvedNode => ({
          type: 'style',
          props: { href, precedence: prefix, nonce: theme.nonce },
          children: [text],
        }))
    if (!isNested) return [...elements, ...children]
    return [
      ...elements,
      { type: theme.as, props: { ...theme.attributes, className: theme.className }, children },
    ]
  })
}
