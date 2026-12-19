import { createContext, createElement, type ReactElement, type ReactNode } from 'react'

/** The keys of a style that a `Text` inherits on the web: the ones the text scope carries. */
export const TEXT_KEYS = [
  'color',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'fontVariant',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textTransform',
] as const

/** The text keys of the styled components above, resolved: a later component's key over an earlier one's. */
export type TextScope = Readonly<Record<string, unknown>>

/** The scope of a component that has no styled component above it that names a text key. */
export const NO_SCOPE: TextScope = Object.freeze({})

/** What a styled `Text` reads, and what a styled component that names a text key, or has a function style, provides. */
export const TextScopeContext = createContext<TextScope>(NO_SCOPE)

/** The scopes made from a scope, by the values they add: the same object while the values stay the same. */
const children = new WeakMap<TextScope, Map<string, TextScope>>()

/** How many scopes one parent keeps: values that change on every render would grow it for ever. */
const MAX_CHILDREN = 32

/** Whether `value` is one that a scope carries: a string or number, or a list of them (`fontVariant`); `'inherit'` is the absence of a value. */
function isCarried(value: unknown): boolean {
  return (
    (typeof value === 'string' && value !== 'inherit') ||
    typeof value === 'number' ||
    Array.isArray(value)
  )
}

/**
 * `parent` with the text keys of `entries` over it, the last entry's key winning; `parent` itself when
 * the entries name none. Equal values give the same object, so that the readers below do not render again.
 */
export function extendScope(parent: TextScope, entries: readonly unknown[]): TextScope {
  let own: Record<string, unknown> | undefined
  for (const entry of entries) {
    for (const key of TEXT_KEYS) {
      const value = (entry as Record<string, unknown>)[key]
      if (!isCarried(value)) continue
      own ??= {}
      own[key] = value
    }
  }
  if (own === undefined) return parent
  let known = children.get(parent)
  if (known === undefined) {
    known = new Map()
    children.set(parent, known)
  }
  const id = JSON.stringify(own)
  let scope = known.get(id)
  if (scope === undefined) {
    if (known.size >= MAX_CHILDREN) known.clear()
    scope = Object.freeze({ ...parent, ...own })
    known.set(id, scope)
  }
  return scope
}

/** `entries` with `scope` first, so that every style of the component wins over it; the same list when the scope is empty. */
export function withScope(scope: TextScope, entries: unknown[]): unknown[] {
  return scope === NO_SCOPE ? entries : [scope, ...entries]
}

/** `element` inside the provider of `scope`: the component keeps the `children` it was given, and what it renders gets the scope. */
export function provideScope(element: ReactElement, scope: TextScope): ReactElement {
  return createElement(TextScopeContext, { value: scope }, element)
}

/**
 * The function children of a `Pressable`, wrapped so that what it returns is inside the provider of the
 * scope that `scopeFor` gives for the `pressed` it is called with.
 */
export function followPress(
  content: (state: { pressed: boolean }) => ReactNode,
  scopeFor: (pressed: boolean) => TextScope
): (state: { pressed: boolean }) => ReactNode {
  return (state) =>
    createElement(TextScopeContext, { value: scopeFor(state.pressed) }, content(state))
}
