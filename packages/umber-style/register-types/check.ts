import type { Expected } from '#case'

/** `true` when `A` and `B` are assignable to each other: for a type that wraps the theme of the case. */
export type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

/** `true` when `T` is the theme that the case expects, in both directions of assignability: what a test compares with `true`. */
export type IsExpected<T> = Same<T, Expected>
