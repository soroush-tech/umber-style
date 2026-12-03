import { MODE_MARK, type CurrentMode, type ModeMarked, type Unmark } from './tokenMode'

/** Sets the mode `mode` as the mark of `value`, and gives `value` back. */
function mark<T extends object, M extends CurrentMode>(
  mode: M,
  value: T
): Unmark<T> & ModeMarked<M> {
  if (typeof value !== 'object' || value === null) {
    throw new TypeError(
      `${mode}() marks an object of a theme and everything under it, and got ${value === null ? 'null' : typeof value}. Mark the object that holds the value, or give a single value its mode in \`$modes\` of the theme ({ $modes: { 'path.to.value': '${mode}' } }).`
    )
  }
  if (!Object.isExtensible(value)) {
    throw new TypeError(
      `${mode}() cannot mark a frozen or sealed object. Mark it before it is frozen, or mark a copy of it ({ ...value }).`
    )
  }
  Object.defineProperty(value, MODE_MARK, {
    value: mode,
    enumerable: true,
    writable: true,
    configurable: true,
  })
  return value as Unmark<T> & ModeMarked<M>
}

/**
 * Marks an object of a theme, and everything under it until a deeper mark, as `variable`: every token
 * is a custom property, which is also the mode of a token with no mark. Gives back the same object, typed as it was and with the mark (a mark over another mark replaces it, as at run time).
 * `defineTheme` reads the mark and writes it into `$modes`; the engine ignores a mark that it has not read.
 */
export function variable<T extends object>(value: T): Unmark<T> & ModeMarked<'variable'> {
  return mark('variable', value)
}

/**
 * Marks an object of a theme, and everything under it until a deeper mark, as `fallback`: a custom
 * property read with the base value as the fallback of `var()`. Gives back the same object, typed as it was and with the mark (a mark over another mark replaces it, as at run time).
 * `defineTheme` reads the mark and writes it into `$modes`; the engine ignores a mark that it has not read.
 */
export function fallback<T extends object>(value: T): Unmark<T> & ModeMarked<'fallback'> {
  return mark('fallback', value)
}

/**
 * Marks an object of a theme, and everything under it until a deeper mark, as `val`: the real value is
 * written in the rules, and no variable is declared. Gives back the same object, typed as it was and with the mark (a mark over another mark replaces it, as at run time).
 * `defineTheme` reads the mark and writes it into `$modes`; the engine ignores a mark that it has not read.
 */
export function val<T extends object>(value: T): Unmark<T> & ModeMarked<'val'> {
  return mark('val', value)
}

/**
 * Marks an object of a theme, and everything under it until a deeper mark, as `asIs`: the engine never
 * writes it, so breakpoints, settings and functions stay as they are. Gives back the same object, typed as it was and with the mark (a mark over another mark replaces it, as at run time).
 * `defineTheme` reads the mark and writes it into `$modes`; the engine ignores a mark that it has not read.
 */
export function asIs<T extends object>(value: T): Unmark<T> & ModeMarked<'asIs'> {
  return mark('asIs', value)
}
