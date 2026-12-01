import { configure } from '@umber-style/react'
import { rtl } from '@umber-style/rtl'

/**
 * The one place that configures the default style, called at the top of every entry that runs first:
 * `instrumentation.ts`, `instrumentation-client.ts` and the root layout. The plugin writes both directions
 * of every class, so the direction is the `dir` attribute of the page alone.
 */
export function setup(): void {
  configure({ prefix: 'rtl', plugins: [rtl()] })
}
