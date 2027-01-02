import { isMarkedValue } from '@umber-style/core/internal'
import type { NativePlugin } from '../pluginTypes'

/** The handler of a marked value that resolves it for a direction (it has `native`), when no plugin does; undefined for a value with none. */
export function readHandler(value: unknown): NativePlugin | undefined {
  if (!isMarkedValue(value)) return undefined
  const handler = value.handler as NativePlugin | undefined
  return handler?.native === undefined ? undefined : handler
}
