/** What a motion does for a visitor who asked for less motion: `end` lands it on its end state with no movement, `none` leaves it as it is. */
export type ReduceMotion = 'none' | 'end'

/** The key of the reduced-motion block of an animation. */
export const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

/**
 * The key of the reduced-motion block of a transition: the same query with a space at its end, which
 * the engine writes without. Two builders spread into one object keep both blocks, because their keys differ.
 */
export const REDUCED_TRANSITION = '@media (prefers-reduced-motion: reduce) '

/** The declarations of the reduced-motion block of a transition: no transition, so the end values apply at once. */
export const NO_TRANSITION = { transition: 'none' } as const
