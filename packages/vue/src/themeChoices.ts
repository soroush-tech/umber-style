import { getCurrentInstance, inject, provide, ssrContextKey, type InjectionKey } from 'vue'
import type { ThemeChoices } from '@umber-style/core'
import { readGivenChoice, readSharedState, type ThemeSetSettings } from '@umber-style/core/internal'

/** What the providers above give of the theme choices of the request. */
export interface GivenChoices {
  /** The choices that a provider below with no `choices` of its own reads. */
  readonly choices: ThemeChoices
  /** The checked name of each switch above, by its key: what the composables start from. */
  readonly names: ReadonlyMap<string, string | undefined>
}

/** What a provider tells `provideChoices` of itself. */
export interface ChoicesProvider {
  /** Its `choices` prop. */
  readonly choices: ThemeChoices | undefined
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
}

// The key of the choices, shared by every copy of the binding in the program.
const CHOICES = readSharedState(
  'vue.theme-choices@1',
  () => Symbol('choices') as InjectionKey<GivenChoices | undefined>
)

/**
 * Whether the component in `setup` renders what a server rendered: on a server, or while it hydrates, when
 * Vue has given it the element already. A component that only the browser mounts reads the store, not the
 * choices, which may be older than what the store holds.
 */
function isServerMarkup(): boolean {
  return inject(ssrContextKey, null) !== null || Boolean(getCurrentInstance()?.vnode.el)
}

/**
 * The name that the server of the page was told for the switch of `key`: undefined without one, and in a
 * component that only the browser mounts. Call it in `setup`.
 */
export function injectGivenName(key: string): string | undefined {
  const given = inject(CHOICES, undefined)?.names.get(key)
  return isServerMarkup() ? given : undefined
}

/**
 * The choices of a provider: its own, else those from above, which it passes on with the name of the switch
 * it holds. With no choices anywhere it passes on nothing. They are read once, in `setup`: they are what the
 * server was told, which a render after it does not change.
 */
export function provideChoices({
  choices: own,
  key,
  set,
  controlled,
}: ChoicesProvider): ProviderChoices {
  const above = inject(CHOICES, undefined)
  const choices = own ?? above?.choices
  const given = set === undefined || key === undefined ? undefined : readGivenChoice(set, choices)
  if (choices !== undefined) {
    const names = new Map(above?.names)
    if (key !== undefined) names.set(key, controlled ?? given)
    provide(CHOICES, { choices, names })
  }
  return {
    given: isServerMarkup() ? given : undefined,
    scriptChoices: controlled === undefined ? choices : undefined,
  }
}
