/** What a motion does for a visitor who asked for less motion: `end` lands it on its end state with no movement, `none` leaves it as it is. */
export type ReduceMotion = 'none' | 'end'

/** The key of the style block that holds the reduced-motion declarations. */
export const REDUCED_MOTION = '@media (prefers-reduced-motion: reduce)'

/** The declarations of the reduced-motion block of a transition: no transition, so the end values apply at once. */
export const NO_TRANSITION = { transition: 'none' } as const
