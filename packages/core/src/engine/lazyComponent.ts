import { createComponentSelector, readStyleArguments } from './css'
import { createStyleList, createThemedSheet, type ThemedSheetOptions } from '../sheet'
import { composeMapProps, isStyledTag, joinTargets, type MapProps } from './styledParts'
import type { KnownPlan, PlannedOptions } from './knownPlan'
import type { StyleInput, StylerOptions } from '../types'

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

/** What `styled(tag, options)(...args)` was given, which is all the statics of a styled component are made of. */
export interface StyledDefinition {
  tag: unknown
  options?: StylerOptions & {
    target?: string
    shouldForwardProp?: (prop: string) => boolean
    mapProps?: MapProps
  }
  args: readonly unknown[]
  /** What a build worked out about the component (`withKnownPlan`). */
  plan?: KnownPlan
}

/** The definition of the stand-in `component`; undefined for anything `createLazyStyled` did not make. */
export function readStyledDefinition(component: unknown): StyledDefinition | undefined {
  return (component as { _definition?: StyledDefinition } | undefined)?._definition
}

/** Gives the stand-in `component`, which has not rendered yet, the plan that a build made for it, and returns it; anything else is returned as it is. */
export function withKnownPlan<C>(component: C, plan: KnownPlan): C {
  const definition = readStyledDefinition(component)
  if (definition) definition.plan = plan
  return component
}

/** The options of `definition` for the real component: those given, with the plan of a build when there is one. */
export function readPlannedOptions<O extends object>(
  options: O | undefined,
  { plan }: StyledDefinition
): O | undefined {
  if (plan === undefined) return options
  return { ...options, knownPlan: plan } satisfies PlannedOptions as unknown as O
}

/** The statics of a styled component that other components read to style it again. */
interface StyledStatics {
  _styles: StyleInput[]
  _tag: unknown
  _shouldForwardProp: ((prop: string) => boolean) | undefined
  _target: string | undefined
  _mapProps: MapProps | undefined
}

/** The name of a static, and the others the same code reads. */
const STYLED_STATICS = ['_styles', '_tag', '_shouldForwardProp', '_target', '_mapProps'] as const

/**
 * The statics a styled component has, from what was given at its definition, with no engine: the tag
 * and the shouldForwardProp of the component it wraps unless the options give their own, the targets
 * joined (inner first), the `mapProps` composed (the component's own first), and the style list
 * (`createStyleList`). It is what the engine's `styled` gives the real component, so styling the
 * stand-in again gives what styling the real one would.
 */
function readDefinedStatics({ tag, options = {}, args }: StyledDefinition): StyledStatics {
  const inner = isStyledTag(tag) ? tag : undefined
  return {
    _styles: createStyleList(options, readStyleArguments(args), inner?._styles),
    _tag: inner?._tag ?? tag,
    _shouldForwardProp: options.shouldForwardProp ?? inner?._shouldForwardProp,
    _target: joinTargets(inner?._target, options.target),
    _mapProps: composeMapProps(options.mapProps, inner?._mapProps),
  }
}

/**
 * A styled component that stands for the one `make` returns, made when it first renders: a module can
 * define it before the engine exists. The statics that styling it again reads (`_styles`, `_tag`,
 * `_shouldForwardProp`, `_target`, `_mapProps`) are getters that give what the definition was given,
 * worked out when first read, and make nothing: a wrapper that copies them when it is defined, or `styled(Card)` over
 * the stand-in, leaves the engine unbound. Its `toString`, the selector of a template or a key
 * (`${Card}:hover &`), needs no engine when the component has a `target`: it is the selector of that, so
 * a module can use it at once. Without a `target` it makes the real component, which is what holds the
 * class the selector is.
 */
export function createLazyStyled<A extends unknown[], R>(
  make: () => (...args: A) => R,
  definition: StyledDefinition,
  readVersion?: () => number,
  length?: number
): (...args: A) => R {
  const { standIn, read } = createLazyFunction(make, readVersion, length)
  let defined: StyledStatics | undefined
  defineLazyStatics(standIn, () => (defined ??= readDefinedStatics(definition)), STYLED_STATICS)
  Object.defineProperty(standIn, '_definition', { value: definition })
  const { target } = definition.options ?? {}
  const toTargetSelector = target ? createComponentSelector(target) : undefined
  Object.defineProperty(standIn, 'toString', {
    value: () => (toTargetSelector === undefined ? String(read()) : toTargetSelector()),
    enumerable: true,
    configurable: true,
    writable: true,
  })
  return standIn
}
