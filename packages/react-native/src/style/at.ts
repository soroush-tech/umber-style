import { at as coreAt, type NestedKey } from '@umber-style/core'
import type { NativeStyleResult } from '../native'

type NativeAt = <K extends NestedKey>(
  key: K,
  style: NativeStyleResult
) => Record<K, NativeStyleResult>

/**
 * `{ [key]: style }` typed so that it can be spread into a style, for a key that is computed:
 * `{ ...at(state('pressed'), { transform: [{ scale: 0.96 }] }) }`. `style` is checked as a style of the platform.
 */
export const at = coreAt as unknown as NativeAt
