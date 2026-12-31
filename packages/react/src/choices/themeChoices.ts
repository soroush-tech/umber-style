// A namespace import: the server build of React has no hooks and no `createContext`, and a server that
// loads the server build of this package with no bundler still loads this module. So nothing here calls
// React when the module loads.
import * as React from 'react'
import type { ThemeChoices } from '@umber-style/core'
import {
  readGivenChoice,
  readRenderChoices,
  readSharedState,
  type ThemeSetSettings,
} from '@umber-style/core/internal'

/** What the providers above give of the theme choices of the request. */
export interface GivenChoices {
  /** The choices that the page is rendered with. */
  readonly choices: ThemeChoices
  /** The checked name of each switch above, by its key: what the hooks read on a server and while hydrating. */
  readonly names: ReadonlyMap<string, string | undefined>
}

/** What a provider tells `useProviderChoices` of itself. */
export interface ChoicesProvider {
  /** The key of the switch it holds, or undefined for one that holds none. */
  readonly key: string | undefined
  /** The settings of its set. */
  readonly set: ThemeSetSettings | undefined
  /** The name the `theme` prop gives. */
  readonly controlled: string | undefined
}

/** What the choices mean for one provider. */
export interface ProviderChoices {
  /** The choice for the switch that the provider holds, checked against its names. */
  readonly given: string | undefined
  /** The choices of the script of the provider: none for a controlled one, whose name no script may change. */
  readonly scriptChoices: ThemeChoices | undefined
  /** `children` in the context of what the providers below read. */
  provide(children: React.ReactNode): React.ReactElement
}

// The context of the choices, shared by every copy of the binding in the program.
const shared = readSharedState('react.theme-choices@1', () => ({
  context: undefined as React.Context<GivenChoices | undefined> | undefined,
}))

/** The context of the choices, made on first use: where this module is loaded with the server build of React, nothing renders it. */
function getChoicesContext(): React.Context<GivenChoices | undefined> {
  shared.context ??= React.createContext<GivenChoices | undefined>(undefined)
  return shared.context
}

/** The name that the server of the page was told for the switch of `key`, or undefined. */
export function useGivenName(key: string): string | undefined {
  return React.useContext(getChoicesContext())?.names.get(key)
}

/**
 * The choices of a provider: those from above, else those of the render (the plugin of `configure` that has
 * them), which it passes on with the name of the switch it holds. With no choices anywhere it passes on
 * nothing. The plugin is asked at the first render only: the choices say what the server rendered.
 */
export function useProviderChoices({ key, set, controlled }: ChoicesProvider): ProviderChoices {
  const Context = getChoicesContext()
  const above = React.useContext(Context)
  // What a part of the page that hydrates later must still read: the HTML was made from these.
  const [own] = React.useState(() => (above === undefined ? readRenderChoices() : undefined))
  const choices = above?.choices ?? own
  const given = set === undefined || key === undefined ? undefined : readGivenChoice(set, choices)
  const name = choices && (controlled ?? given)
  const value = React.useMemo((): GivenChoices | undefined => {
    if (choices === undefined) return undefined
    const names = new Map(above?.names)
    if (key !== undefined) names.set(key, name)
    return { choices, names }
  }, [above, choices, key, name])
  return {
    given,
    scriptChoices: controlled === undefined ? choices : undefined,
    // Always the same element, so that choices that come or go never remount the subtree.
    provide: (children) => React.createElement(Context.Provider, { value }, children),
  }
}

/** The choices of the request, above every provider of the page: what a registry of a server framework was sent. */
export function ChoicesRoot({
  choices,
  children,
}: {
  readonly choices: ThemeChoices | undefined
  readonly children?: React.ReactNode
}): React.ReactElement {
  // Kept from the first render: a part of the page that hydrates later must still read what the HTML was made from.
  const [value] = React.useState(
    (): GivenChoices | undefined => choices && { choices, names: new Map() }
  )
  return React.createElement(getChoicesContext().Provider, { value }, children)
}
