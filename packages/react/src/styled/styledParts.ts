import type { ElementType } from 'react'
import { isSheetEntry, type Cache, type Engine, type StyleInput } from '@umber-style/core'
import {
  addTarget,
  flattenStyle,
  forwardProps,
  prepareStyled as prepareStyledParts,
} from '@umber-style/core/internal'
import { isPropValid } from '@umber-style/is-prop-valid/react'
import type { StyledOptions, StyledStatics } from '../types'

/** The filter of the props of `element`: the one given, whatever the element is; else for a string tag the attributes of HTML and SVG (a custom element, with a hyphen in its name, receives every prop), and none for a component. */
function readFilter(element: ElementType, given: ((prop: string) => boolean) | undefined) {
  if (given || typeof element !== 'string') return given
  return element.includes('-') ? undefined : isPropValid
}

/** Whether `value`, from the `style` prop or `className`, is a plain style object: not a sheet entry, not a class name. */
function isPlainStyle(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !isSheetEntry(value)
}

/** What `style` and `className` add to the class of a render that has neither: nothing, one list for all of them. */
const NO_EXTRA: readonly never[] = []

/**
 * What both builds of `styled` share: the styler, and the element and props that a component renders.
 * `finishClass` is given the class of each render, before the `target`, and returns the one to use.
 */
export function prepareStyled<T>(
  engine: Engine<T>,
  tag: ElementType,
  options: StyledOptions,
  styles: StyleInput[],
  finishClass?: (className: string) => string
) {
  const { baseTag, shouldForward, target, mapProps, styler, readStyler, statics } =
    prepareStyledParts(engine, tag, options, styles)
  // `as` replaces the base unless the filter forwards it. A string tag is always replaced: its default
  // filter does not forward `as`, and a filter given for it is not asked. A component's default forwards
  // every prop, so it is replaced only by a filter that keeps `as` off.
  const isReplaced =
    typeof baseTag === 'string' || (shouldForward !== undefined && !shouldForward('as'))

  /**
   * The element, its props and the engine class for `given`, the props the component received, which
   * `mapProps` turns into the props it uses (nothing runs when there is none); `theme` is the view
   * that function styles read. `isHeld` says whether `style` holds a plain object, the same on a server and in the browser.
   * With `canHold` (the browser), such an object makes a class that the element holds: `hold` counts it,
   * and is undefined when there is nothing to hold. With `cache` (a cache provider's) the class is made
   * by the engine over that cache, and written there.
   */
  const resolve = (given: Record<string, unknown>, theme?: T, canHold = false, cache?: Cache) => {
    const props =
      mapProps === undefined
        ? given
        : (mapProps as (props: Record<string, unknown>) => Record<string, unknown>)(given)
    const own = cache === undefined ? styler : readStyler(engine.withCache(cache))
    // Everything in the style prop, entries and plain objects, joins the one class, after the styles.
    // No style attribute is ever rendered.
    // A handle of a sheet is resolved with the theme of the component, which writes to `cache`; what is
    // left of a style passed from a server component is warned about in development.
    // Most renders have neither, and make no list.
    const hasExtra = props.style !== undefined || props.className !== undefined
    const extra = hasExtra
      ? [
          ...flattenStyle(props.style, undefined, cache ?? engine.cache),
          props.className as string | undefined,
        ]
      : NO_EXTRA
    const isHeld = extra.some(isPlainStyle)
    const held = canHold && isHeld ? own.getHeldClass(props, extra, theme) : undefined
    const made = held ? held.className : own.getClassName(props, extra, theme)
    const className = addTarget(finishClass === undefined ? made : finishClass(made), target)
    const element = isReplaced ? ((props.as as ElementType | undefined) ?? baseTag) : baseTag
    const filter = readFilter(element, shouldForward)

    const forwarded = forwardProps(props, filter, isReplaced, 'className')
    forwarded.className = className || undefined
    return { element, forwarded, className, isHeld, hold: held?.hold }
  }

  return { baseTag, styler, resolve, statics: statics satisfies StyledStatics }
}
