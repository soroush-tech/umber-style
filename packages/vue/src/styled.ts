import { h, normalizeClass, type Component } from 'vue'
import { type Cache, type Engine } from '@umber-style/core'
import {
  addTarget,
  attachLiveNames,
  flattenStyle,
  forwardProps,
  type LiveElement,
  prepareStyled,
  readLiveNames,
  readStyleArguments,
  rootLiveNames,
  withTagShorthands,
} from '@umber-style/core/internal'
import { injectCache } from './CacheProvider'
import type { Styled, StyledComponent, StyledOptions, StyledStatics } from './types'

/** No names: the live values that an element reads, when it reads none. */
const NO_NAMES: readonly string[] = []

/** What an element holds: the function that lets go of its class, and the one that detaches it from its live values. */
interface Holds {
  release: (() => void) | undefined
  detach: () => void
}

/** What each element (or component instance) holds. */
const holds = new WeakMap<object, Holds>()

/**
 * The element that a ref of a component gives (the element of a functional component, the `$el` of an
 * instance) if it takes a style and carries one of `tokens`, the classes of the styled component that
 * read the live values; otherwise undefined: the variable written on another element does not reach it.
 */
function findClassElement(value: object, tokens: readonly string[]): object | undefined {
  const { nodeType, $el } = value as { nodeType?: number; $el?: unknown }
  const element = (nodeType === undefined ? $el : value) as Element | undefined
  return element?.nodeType === 1 &&
    typeof (element as HTMLElement).style?.setProperty === 'function' &&
    tokens.some((token) => element.classList.contains(token))
    ? element
    : undefined
}

/** Roots every name, as nothing can see the element that reads them, and returns the detach that does nothing. */
function rootAll(names: readonly string[]): () => void {
  rootLiveNames(names)
  return () => {}
}

/**
 * The function ref that makes the element hold the class of `hold`, and attaches it to the live values
 * of `names` (the variables it reads). Vue calls the ref of each render with the element when it patches
 * it, and the last one with null when the element is unmounted or no longer has a ref: the element then
 * holds the new class first and lets the old one go, or lets its class go; it is detached from the old
 * values before it is attached to the new, so that a value in both keeps its variable. A functional
 * component has no lifecycle of its own; the ref is the element's.
 */
function createElementRef(
  hold: (() => () => void) | undefined,
  names: readonly string[],
  tokens?: readonly string[]
) {
  let element: object | undefined
  return (value: unknown) => {
    if (value) {
      element = value as object
      const previous = holds.get(element)
      previous?.detach()
      const target = tokens === undefined ? element : findClassElement(element, tokens)
      holds.set(element, {
        release: hold?.(),
        detach:
          target === undefined ? rootAll(names) : attachLiveNames(names, target as LiveElement),
      })
      previous?.release?.()
    } else {
      const current = holds.get(element as object) as Holds
      current.detach()
      current.release?.()
      holds.delete(element as object)
    }
  }
}

/**
 * Makes `styled` over an engine: a functional component that renders the tag with one class. A
 * function style gets the view of the theme of the nearest provider, which `useThemeView` reads. In the
 * browser, an element given a plain object in `style` holds the class that the object made, so that the
 * class is removed when no element uses it. Under a `CacheProvider` the class is made by the engine over
 * the cache it gives, and written there.
 */
export function createStyled<T>(engine: Engine<T>, useThemeView: (cache?: Cache) => T): Styled<T> {
  const styled =
    (tag: string | Component, options: StyledOptions = {}) =>
    (...args: unknown[]) => {
      // Called with styles, or as a tag: a template is one style.
      const styles = readStyleArguments(args)
      const { baseTag, shouldForward, target, mapProps, readStyler, statics } = prepareStyled(
        engine,
        tag,
        options,
        styles
      )
      // `as` replaces a string tag. A component is replaced only by a filter that keeps `as` off;
      // otherwise it is always rendered, and is given `as`. The same rule as the React binding.
      const isReplaced =
        typeof baseTag === 'string' || (shouldForward !== undefined && !shouldForward('as'))

      const Styled: StyledComponent = Object.assign(
        (
          _props: Record<string, unknown>,
          { attrs: given, slots }: Pick<Parameters<StyledComponent>[1], 'attrs' | 'slots'>
        ) => {
          // What the component received, mapped first; everything after reads the mapped attributes.
          const attrs =
            mapProps === undefined
              ? given
              : (mapProps as (attrs: Record<string, unknown>) => Record<string, unknown>)(given)
          const cache = injectCache()
          const local = cache === undefined ? engine : engine.withCache(cache)
          const own = readStyler(local)
          // An entry that Vue merged into an object is found by its name: in the cache of the
          // provider, else in the engine's, where an entry made at module scope is.
          const findEntry =
            local === engine
              ? engine.cache.findEntry
              : (name: string) => local.cache.findEntry(name) ?? engine.cache.findEntry(name)
          // Everything in the style attribute, entries and plain objects, joins the one class, after
          // the styles. No style attribute is ever rendered; a string is an error.
          // A handle of a sheet is resolved with the theme of the component (`useStyle` in this render).
          const extra = [
            ...flattenStyle(attrs.style, findEntry, local.cache),
            normalizeClass(attrs.class),
          ]
          const theme = own.isDynamic ? useThemeView(cache) : undefined
          // Only the browser lets a class go; a server render keeps every class.
          const held =
            typeof document !== 'undefined' && attrs.style
              ? own.getHeldClass(attrs, extra, theme)
              : undefined
          const className = addTarget(
            held ? held.className : own.getClassName(attrs, extra, theme),
            target
          )
          const element = isReplaced
            ? ((attrs.as as string | Component | undefined) ?? baseTag)
            : baseTag

          const forwarded = forwardProps(attrs, shouldForward, isReplaced, 'class')
          forwarded.class = className || undefined
          // In the browser, an element that reads live values is written the variable of each, on itself.
          const read =
            typeof document === 'undefined' ? NO_NAMES : readLiveNames(local.cache, className)
          // A component gives its element or instance as the ref: the variable goes on the element it
          // finds there with a class of this one, and the values are rooted when there is none.
          const tokens =
            read.length === 0 || typeof element === 'string'
              ? undefined
              : className.split(' ').filter((token) => readLiveNames(local.cache, token).length > 0)
          if (held?.hold || read.length > 0) {
            forwarded.ref = createElementRef(held?.hold, read, tokens)
          }
          return h(element, forwarded, slots)
        },
        statics satisfies StyledStatics
      )
      // The attributes are forwarded here, so Vue must not put them on the root a second time.
      Styled.inheritAttrs = false
      return Styled
    }
  return withTagShorthands(styled) as unknown as Styled<T>
}
