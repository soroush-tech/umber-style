import { use } from 'react'
import { isEmStyle, resolveEms } from '../native'
import { warnAboutEmBase } from '../window'
import { TextScopeContext, type TextScope } from './textScope'

/**
 * What a styled component does with the ems of one element, made when the component is made: the function
 * gives `entries` with their lengths in `em` as points, against their own `fontSize`, else the text size
 * above: `parent` for a component that provides the text scope (`isProvider`), which has read it, or for any
 * other the context, which is read only when an entry holds an em. The same list when none does.
 */
export function createElementEms(remBase: number, name: string | undefined, isProvider: boolean) {
  const warnAboutBase = (key: string, value: string) => warnAboutEmBase(key, value, remBase, name)
  return (entries: unknown[], parent: TextScope): unknown[] => {
    if (!entries.some(isEmStyle)) return entries
    // `use` of a context may be conditional. This runs in a render: the component's, or the one of the
    // `Pressable` that calls a `style` function, which has the same providers above it.
    // oxlint-disable-next-line react-hooks/rules-of-hooks
    const above = isProvider ? parent : use(TextScopeContext)
    return resolveEms(entries, above.fontSize, remBase, warnAboutBase)
  }
}
