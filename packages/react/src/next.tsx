'use client'

// Types only: this entry loads nothing, so it works with no `next` installed.
import type { ReactElement, ReactNode } from 'react'
import type { UmberCache as Cache } from '@umber-style/core'

/** @deprecated Import from @umber-style/next instead. */
export type UmberCache = Cache

/** What the placeholder takes: the props the registry had, so a call of it still compiles. */
interface PlaceholderProps {
  /** The page, or the part of it whose styles the registry writes. */
  readonly children?: ReactNode
  /** A cache made for the request. */
  readonly cache?: Cache
}

/** @deprecated Import from @umber-style/next instead. */
export type StyleRegistryProps = PlaceholderProps

/**
 * @deprecated Import from @umber-style/next instead.
 *
 * Not a registry: rendering it throws an error that names `@umber-style/next`. An error, not a component
 * that renders its children and collects no style, which would leave a page half working.
 */
export function StyleRegistry(_props: PlaceholderProps): ReactElement {
  throw new Error(
    "@umber-style/react/next has no StyleRegistry any more: install @umber-style/next and write import { StyleRegistry } from '@umber-style/next'."
  )
}
