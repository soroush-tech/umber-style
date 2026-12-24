/** The media query of a device that prefers dark. */
const DARK_QUERY = '(prefers-color-scheme: dark)'

/** Whether the device of this page prefers dark; false where there is no `matchMedia`. */
export function readDeviceDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches
}

/** Calls `listener` when the device's colour scheme changes; returns the call that stops it. */
export function watchDeviceScheme(listener: () => void): () => void {
  if (typeof matchMedia !== 'function') return () => {}
  const query = matchMedia(DARK_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
