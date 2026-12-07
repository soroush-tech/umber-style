/** A cleanup that does nothing: what a listener returns where there is no window. */
export function noop(): void {}

/** Listens to `type` on `target` and returns what stops listening. */
export function listen<E extends Event>(
  target: EventTarget,
  type: string,
  handler: (event: E) => void,
  options?: AddEventListenerOptions
): () => void {
  target.addEventListener(type, handler as EventListener, options)
  return () => target.removeEventListener(type, handler as EventListener, options)
}
