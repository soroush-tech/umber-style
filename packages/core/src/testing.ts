import { markReset } from './cache'
import { resetConfiguration } from './engine'
import { themeSwitch } from './theme'

/** `process` where there is one, as `./dev/devChecks.ts` declares it. */
declare const process: { env: { NODE_ENV?: string } }

/**
 * Clears what `configure` holds and unbinds every default style, in every binding and copy of the
 * program, forgets the names that theme switches hold, and has every cache forget its root theme and theme sets, so that each test file configures its own. It throws in production.
 */
export function resetForTests(): void {
  if (typeof process === 'object' && process.env?.NODE_ENV === 'production') {
    throw new Error(
      'resetForTests is for tests: it does nothing useful in production, so it throws.'
    )
  }
  resetConfiguration()
  themeSwitch.clear()
  markReset()
}
