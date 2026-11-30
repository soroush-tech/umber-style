import { resetConfiguration } from './configuration'

/** `process` where there is one, as `devChecks.ts` declares it. */
declare const process: { env: { NODE_ENV?: string } }

/**
 * Clears what `configure` holds and unbinds every default style, in every binding and copy of the
 * program, so that each test file configures its own. It throws in production.
 */
export function resetForTests(): void {
  if (typeof process === 'object' && process.env != null && process.env.NODE_ENV === 'production') {
    throw new Error(
      'resetForTests is for tests: it does nothing useful in production, so it throws.'
    )
  }
  resetConfiguration()
}
