/** A duration or a delay: a number of milliseconds, or a token or any CSS time as text (`var(--x)`, `1s`). */
export type MotionTime = number | string

/** The CSS text of a time: a number is milliseconds, a string is left as it is. */
export function formatTime(time: MotionTime): string {
  return typeof time === 'number' ? `${time}ms` : time
}
