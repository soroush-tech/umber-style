import { bounce, cubicBezier, overshoot, spring, wiggle } from './easingValues'

/**
 * A family's out-in: its in-out with the axes swapped, which inverts the curve. The arguments are the
 * in-out's two control points, `p1` and `p2`; each one's x and y change places.
 */
function outIn(p1x: number, p1y: number, p2x: number, p2y: number): string {
  return cubicBezier(p1y, p1x, p2y, p2x)
}

/** The studio's springs are one "bounce" number: stiffness 100, mass 1, damping 20(1-b) to 2 decimals. */
function bouncySpring(amount: number): string {
  return spring({ stiffness: 100, damping: Number((20 * (1 - amount)).toFixed(2)), mass: 1 })
}

/** Ease in: `cubic-bezier(0.42, 0, 1, 1)`. */
export const easeIn = cubicBezier(0.42, 0, 1, 1)
/** Ease out: `cubic-bezier(0, 0, 0.58, 1)`. */
export const easeOut = cubicBezier(0, 0, 0.58, 1)
/** Ease in and out: `cubic-bezier(0.42, 0, 0.58, 1)`. */
export const easeInOut = cubicBezier(0.42, 0, 0.58, 1)
/** Ease in back: pulls back before it goes. */
export const easeInBack = cubicBezier(0.36, 0, 0.66, -0.56)
/** Ease out back: goes past the end, then returns. */
export const easeOutBack = cubicBezier(0.34, 1.56, 0.64, 1)
/** Ease in and out back: pulls back, then goes past the end. */
export const easeInOutBack = cubicBezier(0.68, -0.6, 0.32, 1.6)

export const sineIn = cubicBezier(0.12, 0, 0.39, 0)
export const sineOut = cubicBezier(0.61, 1, 0.88, 1)
export const sineInOut = cubicBezier(0.37, 0, 0.63, 1)
export const sineOutIn = outIn(0.37, 0, 0.63, 1)

export const quadIn = cubicBezier(0.11, 0, 0.5, 0)
export const quadOut = cubicBezier(0.5, 1, 0.89, 1)
export const quadInOut = cubicBezier(0.45, 0, 0.55, 1)
export const quadOutIn = outIn(0.45, 0, 0.55, 1)

export const cubicIn = cubicBezier(0.32, 0, 0.67, 0)
export const cubicOut = cubicBezier(0.33, 1, 0.68, 1)
export const cubicInOut = cubicBezier(0.65, 0, 0.35, 1)
export const cubicOutIn = outIn(0.65, 0, 0.35, 1)

export const quartIn = cubicBezier(0.5, 0, 0.75, 0)
export const quartOut = cubicBezier(0.25, 1, 0.5, 1)
export const quartInOut = cubicBezier(0.76, 0, 0.24, 1)
export const quartOutIn = outIn(0.76, 0, 0.24, 1)

export const quintIn = cubicBezier(0.64, 0, 0.78, 0)
export const quintOut = cubicBezier(0.22, 1, 0.36, 1)
export const quintInOut = cubicBezier(0.83, 0, 0.17, 1)
export const quintOutIn = outIn(0.83, 0, 0.17, 1)

export const expoIn = cubicBezier(0.7, 0, 0.84, 0)
export const expoOut = cubicBezier(0.16, 1, 0.3, 1)
export const expoInOut = cubicBezier(0.87, 0, 0.13, 1)
export const expoOutIn = outIn(0.87, 0, 0.13, 1)

export const circIn = cubicBezier(0.55, 0, 1, 0.45)
export const circOut = cubicBezier(0, 0.55, 0.45, 1)
export const circInOut = cubicBezier(0.85, 0, 0.15, 1)
export const circOutIn = outIn(0.85, 0, 0.15, 1)

/*
 * The physics presets are getters: a ramp is sampled the first time it is read, so importing the
 * package costs nothing for the ones an app never uses.
 */

/** Springs, by name: `slow`, `gentle`, `quick`, `bouncy`, `heavy`, `drop`, `glide`, `snap`, `lazy`, `elastic`. */
export const springs = Object.freeze({
  get slow() {
    return bouncySpring(0)
  },
  get gentle() {
    return bouncySpring(0.25)
  },
  get quick() {
    return bouncySpring(0.42)
  },
  get bouncy() {
    return bouncySpring(0.69)
  },
  get heavy() {
    return spring({ stiffness: 100, damping: 20, mass: 4 })
  },
  get drop() {
    return spring({ stiffness: 150, damping: 8, mass: 1 })
  },
  get glide() {
    return spring({ stiffness: 50, damping: 14, mass: 1 })
  },
  get snap() {
    return spring({ stiffness: 300, damping: 30, mass: 1 })
  },
  get lazy() {
    return spring({ stiffness: 40, damping: 10, mass: 2 })
  },
  get elastic() {
    return spring({ stiffness: 200, damping: 4, mass: 1 })
  },
})

/** Bounces, by name: `firm`, `soft`, `sharp`, `subtle`, `playful`, `springy`. */
export const bounces = Object.freeze({
  get firm() {
    return bounce({ bounces: 3, damping: 35, mass: 1 })
  },
  get soft() {
    return bounce({ bounces: 2, damping: 45, mass: 1.5 })
  },
  get sharp() {
    return bounce({ bounces: 4, damping: 25, mass: 1 })
  },
  get subtle() {
    return bounce({ bounces: 2, damping: 50, mass: 1 })
  },
  get playful() {
    return bounce({ bounces: 5, damping: 20, mass: 1 })
  },
  get springy() {
    return bounce({ bounces: 6, damping: 15, mass: 1 })
  },
})

/** Wiggles, by name: `subtle`, `energetic`, `playful`, `sharp`, `smooth`, `intense`, `dynamic`. */
export const wiggles = Object.freeze({
  get subtle() {
    return wiggle({ wiggles: 1, damping: 30, mass: 1 })
  },
  get energetic() {
    return wiggle({ wiggles: 4, damping: 10, mass: 1 })
  },
  get playful() {
    return wiggle({ wiggles: 3, damping: 20, mass: 1 })
  },
  get sharp() {
    return wiggle({ wiggles: 2, damping: 40, mass: 1 })
  },
  get smooth() {
    return wiggle({ wiggles: 1.5, damping: 15, mass: 2 })
  },
  get intense() {
    return wiggle({ wiggles: 6, damping: 5, mass: 1 })
  },
  get dynamic() {
    return wiggle({ wiggles: 3, damping: 30, mass: 0.5 })
  },
})

/** Overshoots, by name: `soft`, `firm`, `smooth`, `dynamic`, `dramatic`. */
export const overshoots = Object.freeze({
  get soft() {
    return overshoot({ damping: 50, mass: 1 })
  },
  get firm() {
    return overshoot({ damping: 40, mass: 1 })
  },
  get smooth() {
    return overshoot({ damping: 60, mass: 1.5 })
  },
  get dynamic() {
    return overshoot({ damping: 30, mass: 1 })
  },
  get dramatic() {
    return overshoot({ damping: 20, mass: 1 })
  },
})
