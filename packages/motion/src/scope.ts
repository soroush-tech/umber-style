/** The lists of cleanups of the scopes whose setup is running now, the innermost last. */
const stack: (() => void)[][] = []

/**
 * Hands `cleanup` to the scope whose setup is running, if there is one, and returns it. It is the one
 * hook that effects, listeners, delays and values register with, and it is not part of the public API.
 */
export function registerCleanup(cleanup: () => void): () => void {
  stack.at(-1)?.push(cleanup)
  return cleanup
}

/**
 * Runs `setup` and collects every cleanup that the effects, listeners, delays and values created while it
 * runs return or have (a value's `destroy`). The function it returns ends them all, the last made first,
 * and a second call does nothing. A scope made inside another is one of the cleanups of the outer one.
 * Only what is created while `setup` runs is collected: what it creates later, from a callback, is not.
 * If `setup` throws, what it had made is ended and the error is thrown again.
 */
export function scope(setup: () => void): () => void {
  const cleanups: (() => void)[] = []
  let isStopped = false
  const stop = () => {
    if (isStopped) return
    isStopped = true
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
  }
  stack.push(cleanups)
  try {
    setup()
  } catch (error) {
    stop()
    throw error
  } finally {
    stack.pop()
  }
  return registerCleanup(stop)
}
