'use client'

import { createElement, type ReactElement } from 'react'
import { isDevelopment } from '@umber-style/core'
import { StyleRegistry as Registry, type StyleRegistryProps } from './registry'

/** @deprecated Import from @umber-style/next instead; @umber-style/react/next is removed in 1.0. */
export type { UmberCache } from './registry'

/** @deprecated Import from @umber-style/next instead; @umber-style/react/next is removed in 1.0. */
export type { StyleRegistryProps }

/** The text of the warning: what is deprecated, until when, and what to install and import instead. */
const MESSAGE =
  '@umber-style/react/next is deprecated and will be removed in 1.0: install @umber-style/next and import StyleRegistry from @umber-style/next instead.'

let hasWarned = false

/**
 * @deprecated Import from @umber-style/next instead; @umber-style/react/next is removed in 1.0.
 *
 * The registry of `@umber-style/next`, the same component. The first time it renders, in development, it
 * says so once in the console; only a development build (`isDevelopment()` of the core) warns. It warns when it
 * renders, not when the module loads, so a server build or a test that only imports the entry stays quiet.
 */
export function StyleRegistry(props: StyleRegistryProps): ReactElement {
  if (!hasWarned && isDevelopment()) {
    hasWarned = true
    console.warn(MESSAGE)
  }
  return createElement(Registry, props)
}
