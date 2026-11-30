import { createComponentSelector } from './css'
import { createThemedSheet, type ThemedSheetOptions } from './themedEntry'

/** A function that stands for the one a maker returns, and the way to read that one. */
export interface LazyFunction<A extends unknown[], R> {
  /** The stand-in: calls the real function with the same arguments, making it first when it is not made. */
  readonly standIn: (...args: A) => R
  /** The real function, made on the first read, and made again when the version it was made for is not the current one. */
  read(): (...args: A) => R
}

/**
 * A function that stands for the one `make` returns, which is made when the stand-in is first called, or
 * when `read` is: a component that a module defines before the engine it needs may exist. With
 * `readVersion`, the real function is made again when the version changes (a default style bound again
 * after its options were replaced). The stand-in takes `length` arguments by its `length`, which is what a
 * framework reads to decide whether to give a functional component its context (Vue does).
 */
export function createLazyFunction<A extends unknown[], R>(
  make: () => (...args: A) => R,
  readVersion: () => number = () => 0,
  length = 0
): LazyFunction<A, R> {
  let made: ((...args: A) => R) | undefined
  let madeAt = 0
  const read = (): ((...args: A) => R) => {
    const version = readVersion()
    if (made === undefined || madeAt !== version) {
      made = make()
      madeAt = version
    }
    return made
  }
  const standIn = (...args: A): R => read()(...args)
  Object.defineProperty(standIn, 'length', { value: length })
  return { standIn, read }
}

/**
 * Gives `target` an enumerable getter for each of `names`, which reads the member of what `read` gives:
 * the statics of a component whose real one is not made yet. A wrapper that copies the descriptors of
 * `target` copies the getters, and reads nothing.
 */
export function defineLazyStatics(
  target: object,
  read: () => object,
  names: readonly string[]
): void {
  for (const name of names) {
    Object.defineProperty(target, name, {
      get: () => (read() as Record<string, unknown>)[name],
      enumerable: true,
      configurable: true,
    })
  }
}

/**
 * A sheet made from a function of the theme, stood in for until its engine exists: `members` of the
 * sheet `make` returns (`resolve`, and `prepare` on React Native) are functions that make it on their first
 * call, and the handles of the sheet (`sheet.card`) are made by `createThemedSheet` over the stand-in,
 * with the options `createOptions` gives for it. Reading a handle makes nothing.
 */
export function createDeferredThemedSheet<S extends object>(
  make: () => S,
  members: readonly (keyof S & string)[],
  createOptions: (standIn: object) => ThemedSheetOptions
): S {
  let made: S | undefined
  const standIn = {} as Record<string, unknown>
  for (const member of members) {
    standIn[member] = (...args: unknown[]) => {
      made ??= make()
      return (made[member] as (...all: unknown[]) => unknown)(...args)
    }
  }
  return createThemedSheet(standIn, createOptions(standIn)) as S
}

/** The statics of a styled component that other components read to style it again. */
const STYLED_STATICS = ['_styles', '_tag', '_shouldForwardProp', '_target'] as const

/**
 * A styled component that stands for the one `make` returns, made when it first renders: a module can
 * define it before the engine exists. The statics that styling it again reads (`_styles`, `_tag`,
 * `_shouldForwardProp`, `_target`) are getters that make the real component when they are read, and its
 * `toString`, the selector of a template or a key (`${Card}:hover &`), needs no engine when the
 * component has a `target`: it is the selector of that, so a module can use it at once. Without a
 * `target` it makes the real component, which is what holds the class the selector is.
 */
export function createLazyStyled<A extends unknown[], R>(
  make: () => (...args: A) => R,
  target: string | undefined,
  readVersion?: () => number,
  length?: number
): (...args: A) => R {
  const { standIn, read } = createLazyFunction(make, readVersion, length)
  defineLazyStatics(standIn, read, STYLED_STATICS)
  const toTargetSelector = target ? createComponentSelector(target) : undefined
  Object.defineProperty(standIn, 'toString', {
    value: () => (toTargetSelector === undefined ? String(read()) : toTargetSelector()),
    enumerable: true,
    configurable: true,
    writable: true,
  })
  return standIn
}
