import { readSharedState } from '../state'

/** How many times `resetForTests` ran in this program: every cache of every copy of the core reads it. */
const epoch = readSharedState('core.reset-epoch@1', () => ({ count: 0 }))

/** Tells every cache, whichever copy of the core made it, that a test reset ran: each forgets its root state at its next use. */
export function markReset(): void {
  epoch.count++
}

/** The number of resets so far: a cache that holds another number than this one has been reset since it last looked. */
export function readResetCount(): number {
  return epoch.count
}
