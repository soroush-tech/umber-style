import type { StyleInput, StylerOptions } from '../types'
import { createComponentSelector } from './css'
import type { Engine, Styler } from './engineTypes'

/** The `mapProps` of a component: a function of the props it received that gives the props it uses. */
export type MapProps = (props: never) => object

/** What a styled component of any binding keeps, so that styling it again flattens into one element. */
export interface StyledMarks<Tag> {
  /** Every style of the component, the styles of the components it wraps first. */
  readonly _styles: readonly StyleInput[]
  /** The tag or component that is finally rendered. */
  readonly _tag: Tag
  /** The filter of the props or attributes the component was given, or its inner component's. */
  readonly _shouldForwardProp?: (prop: string) => boolean
  /** The `target` classes of the component and of the components it wraps. */
  readonly _target?: string
  /** The `mapProps` of the component and of the components it wraps, the component's own first. */
  readonly _mapProps?: MapProps
}

/** The options of `styled(tag, options)` that the preparation reads: those of the styler, the filter of props and the `target`. */
export interface StyledPartsOptions extends StylerOptions {
  /** Whether a prop is forwarded to the element. */
  shouldForwardProp?: (prop: string) => boolean
  /** A class name of the element's own, after the engine's classes. */
  target?: string
  /** What the component does to the props it received before it uses them. */
  mapProps?: MapProps
}

/** Whether `tag` is a styled component of any binding: a function that has `_styles`. */
export function isStyledTag<Tag>(tag: Tag): tag is Tag & StyledMarks<Tag> {
  return typeof tag === 'function' && '_styles' in tag
}

/** The `target` of a component that wraps one: the inner target first, then its own; undefined when neither is given. */
export function joinTargets(
  inner: string | undefined,
  own: string | undefined
): string | undefined {
  return [inner, own].filter(Boolean).join(' ') || undefined
}

/**
 * The `mapProps` of a component that wraps one: the component's own (`outer`) runs first, then the inner
 * one's, on what the outer gave. Neither gives undefined, one gives that function itself.
 */
export function composeMapProps(
  outer: MapProps | undefined,
  inner: MapProps | undefined
): MapProps | undefined {
  if (outer === undefined || inner === undefined) return outer ?? inner
  return (props) => (inner as (props: object) => object)((outer as (props: never) => object)(props))
}

/** `className` with `target` after it, or `target` alone where there is no class; `className` as it is without a `target`. */
export function addTarget(className: string, target: string | undefined): string {
  if (!target) return className
  return className ? `${className} ${target}` : target
}

/**
 * The props or attributes that the element is given: all but those of `styled` (`as` where it replaces the
 * base, `theme`, the class attribute `classKey`, `style`), and of those only what `filter` lets through when
 * there is one.
 */
export function forwardProps(
  props: Readonly<Record<string, unknown>>,
  filter: ((prop: string) => boolean) | undefined,
  isReplaced: boolean,
  classKey: string
): Record<string, unknown> {
  const forwarded: Record<string, unknown> = {}
  for (const key of Object.keys(props)) {
    const isOwn =
      (isReplaced && key === 'as') || key === 'theme' || key === classKey || key === 'style'
    if (!isOwn && (!filter || filter(key))) forwarded[key] = props[key]
  }
  return forwarded
}

/**
 * What a web binding's `styled(tag, options)(...styles)` prepares before it makes the component: the tag
 * that is finally rendered, the filter of props, the `mapProps` and the `target` it inherits from a
 * styled component it wraps, the styler of the engine, the function that gives the styler of the engine over another cache (a
 * cache provider's, made on first use), and the statics that styling the component again reads.
 */
export function prepareStyled<T, Tag>(
  engine: Engine<T>,
  tag: Tag,
  options: StyledPartsOptions,
  styles: readonly StyleInput[]
) {
  const inner = isStyledTag(tag) ? tag : undefined
  const baseTag: Tag = inner?._tag ?? tag
  const shouldForward = options.shouldForwardProp ?? inner?._shouldForwardProp
  const target = joinTargets(inner?._target, options.target)
  const mapProps = composeMapProps(options.mapProps, inner?._mapProps)
  const styler = engine.createStyler(options, styles, inner?._styles)
  const stylers = new WeakMap<Engine<T>, Styler>()
  const readStyler = (local: Engine<T>): Styler => {
    if (local === engine) return styler
    let made = stylers.get(local)
    if (made === undefined) {
      made = local.createStyler(options, styles, inner?._styles)
      stylers.set(local, made)
    }
    return made
  }
  const statics = {
    _styles: styler.styles,
    _tag: baseTag,
    _shouldForwardProp: shouldForward,
    _target: target,
    _mapProps: mapProps,
    // The component as a selector in a template or a key: `${Button}:hover &`.
    toString: createComponentSelector(options.target, styler),
  }
  return { baseTag, shouldForward, target, mapProps, styler, readStyler, statics }
}
