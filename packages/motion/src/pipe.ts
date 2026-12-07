/** A function from a value to a value. */
type Step<A, B> = (value: A) => B

/**
 * The function that runs `steps` from left to right, each given what the one before returned. With no
 * step it returns its input.
 */
export function pipe<A, B>(first: Step<A, B>): Step<A, B>
export function pipe<A, B, C>(first: Step<A, B>, second: Step<B, C>): Step<A, C>
export function pipe<A, B, C, D>(
  first: Step<A, B>,
  second: Step<B, C>,
  third: Step<C, D>
): Step<A, D>
export function pipe<A, B, C, D, E>(
  first: Step<A, B>,
  second: Step<B, C>,
  third: Step<C, D>,
  fourth: Step<D, E>
): Step<A, E>
export function pipe<T>(...steps: Step<T, T>[]): Step<T, T>
export function pipe(...steps: Step<unknown, unknown>[]): Step<unknown, unknown> {
  return (value) => steps.reduce((current, step) => step(current), value)
}
