import { createElement, type ReactElement } from 'react'
import { StyleRegistry as ClientStyleRegistry, type StyleRegistryProps } from './index'
import { readRequestRecord } from './requestRecord.server'

export type { StyleRegistryProps, UmberCache } from './index'

/**
 * The server components build of `StyleRegistry`: the client one, which it gives the theme choices that
 * `readThemeChoices` has read in this request before it renders, for every provider below.
 */
export function StyleRegistry(props: StyleRegistryProps): ReactElement {
  const { choices } = readRequestRecord()
  return createElement(
    ClientStyleRegistry,
    // With none read the payload of the request is as without this build.
    choices === undefined ? props : ({ ...props, choices } as StyleRegistryProps)
  )
}
