import type { Cache, ClassValue } from '../cache'
import {
  callCheckedStyle,
  createLabel,
  createStyleArgument,
  createStyleList,
  isSheetEntry,
  isStyleFunction,
  labelStyles,
  rejectThemedEntries,
  splitLeading,
} from '../sheet'
import { joinLabels, type WebStyleObject } from '../style'
import type { StyleFunction, StyleInput, StylerOptions, StyleResult } from '../types'
import { readAsAttached } from '../theme'
import { checkStyleResult } from './engineChecks'
import type { Styler } from './engineTypes'

/** Whether `value`, given to a styled component from outside, is a plain style object: not a sheet entry, not a class name. */
function isPlainStyle(value: ClassValue): boolean {
  return typeof value === 'object' && value !== null && !isSheetEntry(value)
}

/** What the stylers of an engine read from the engine they are part of. */
interface StylerContext {
  cache: Cache
  /** Whether the development checks are on. */
  isChecked: boolean
  /** Whether a component's list is split into a base class and a props class: the engine's option, else the cache's. */
  isBaseSplit: boolean
  /** What wraps the theme that a style function gets, under a label (`Engine.guardTheme`). */
  guardView: (view: object, label: string) => object
  /** The tokens of the base theme; throws while there is none. */
  readTokens: () => { refs: unknown }
}

/** The `createStyler` of an engine. */
export function createStylerFactory(context: StylerContext) {
  const { cache, isChecked, isBaseSplit, guardView, readTokens } = context
  return (
    stylerOptions: StylerOptions,
    styles: readonly StyleInput[],
    inherited: readonly StyleInput[] = []
  ): Styler => {
    // A handle of a sheet made from a function of the theme has no theme among the styles of a component.
    rejectThemedEntries(styles, 'styled()')
    const label = createLabel(stylerOptions)
    const list = createStyleList(stylerOptions, styles, inherited)
    // The label of the component: the class names of its styles carry that one alone, not the labels of the chain.
    const labels = list.filter((style) => labelStyles.has(style as object)) as { label: string }[]
    const fullLabel = labels.reduce((joined, style) => joinLabels(joined, style.label), '')
    // How much of `list` is the wrapped component's, once its label is left out (see `createStyleList`).
    const inheritedLength = list.length - styles.length - labels.length
    const hasFunction = list.some(isStyleFunction)
    // What a function returns is checked with the development checks (the option, else those of the
    // cache, or a development build); a list needs no work of its own here, because the cache reads lists
    // in order.
    const isResultChecked = hasFunction && isChecked
    // With the checks, what a write into the frozen argument of a style function is thrown again with.
    const ownerName = label ? ` of "${label}"` : ''
    const owner = isChecked ? `[${cache.prefix}] A style function${ownerName}` : ''
    const resolveStyle = (
      style: StyleFunction<unknown, Record<string, unknown>>,
      argument: Record<string, unknown>
    ): StyleResult => {
      if (!isChecked) return style(argument as never)
      return checkStyleResult(
        cache.prefix,
        label,
        callCheckedStyle(style, argument as never, owner)
      )
    }
    /**
     * The results of `source` for one render: a function is called with the one argument of the render,
     * made when the first function is met (frozen with the checks), so every function of the element gets
     * the same object and no other render ever does.
     */
    const resolveAll = (
      source: readonly StyleInput[],
      props: Record<string, unknown>,
      theme: unknown
    ): StyleResult[] => {
      let argument: Record<string, unknown> | undefined
      return source.map((style) => {
        if (typeof style !== 'function') return style
        argument ??= createStyleArgument(
          props,
          guardView((theme ?? readTokens().refs) as object, label),
          isChecked
        )
        return resolveStyle(style as StyleFunction<unknown, Record<string, unknown>>, argument)
      })
    }

    /**
     * The base class (written first), the classes in front of the props class (the base, after the class
     * of a wrapped component that has no function, where the base stands in for it), and the styles that
     * make the props class, which is made for each render.
     */
    interface Plan {
      baseClass: string
      leading: string
      propsStyles: readonly StyleInput[]
    }

    // Without `hasBaseClass`, or without any function, the split does not depend on the theme: the whole
    // list is the base when it has no function, and the props part when it has one.
    let fixed: Plan | undefined
    const getFixed = (): Plan => {
      if (fixed) return fixed
      const baseClass = hasFunction ? '' : cache.css(...(list as WebStyleObject[]))
      fixed = { baseClass, leading: baseClass, propsStyles: hasFunction ? list : [] }
      return fixed
    }

    // A wrapped component with no function has one class, which is its selector (`${Inner}`).
    const isInheritedStatic = !inherited.some(isStyleFunction)
    /**
     * The base class and what goes in front of the props class, for the base `base`. It carries the
     * label of this component, also when it is made of the wrapped component's styles alone. When the
     * wrapped component has no function, the base is its styles under this label; the class of the wrapped
     * component, which the element carried before, stays in front when it is another class, so that the
     * wrapped component as a selector still matches the element.
     */
    const createBase = (base: StyleResult[]): Pick<Plan, 'baseClass' | 'leading'> => {
      if (!base.some(Boolean)) return { baseClass: '', leading: '' }
      const styles = base as WebStyleObject[]
      const baseClass = cache.css(...styles, ...labels)
      if (base.length > inheritedLength || !isInheritedStatic) {
        return { baseClass, leading: baseClass }
      }
      const before = cache.css(...(inherited as WebStyleObject[]))
      return { baseClass, leading: before === baseClass ? baseClass : `${before} ${baseClass}` }
    }

    // With functions, where the props part starts depends on the theme view, because a function that
    // reads only the theme is part of the base, and what it reads from the theme may differ per view.
    // A view is worked out once, with the props of the first call: a function that read no prop then
    // takes the same path for every later call with that view.
    const plans = new WeakMap<object, Plan>()
    const makePlan = (props: Record<string, unknown>, view: object): Plan => {
      const split = splitLeading(list, props, guardView(view, label), isChecked ? owner : undefined)
      const { propsFrom } = split
      const base = isResultChecked
        ? (checkStyleResult(cache.prefix, label, split.base) as StyleResult[])
        : split.base
      const hasProps = propsFrom < list.length
      return {
        ...createBase(base),
        propsStyles: hasProps ? [...labels, ...list.slice(propsFrom)] : [],
      }
    }
    const getPlan = (props: Record<string, unknown>, theme: unknown): Plan => {
      if (!isBaseSplit || !hasFunction) return getFixed()
      const view = (theme ?? readTokens().refs) as object
      let plan = plans.get(view)
      if (plan === undefined) {
        plan = makePlan(props, view)
        plans.set(view, plan)
      }
      return plan
    }

    /** The classes of the styles: the base, then the props class that is made after it. */
    const getOwn = (plan: Plan, props: Record<string, unknown>, theme: unknown) => {
      const { baseClass, leading, propsStyles } = plan
      if (propsStyles.length === 0) return leading
      const resolved = resolveAll(propsStyles, props, theme)
      const second = cache.cssWith({ after: baseClass }, ...resolved)
      return [leading, second].filter(Boolean).join(' ')
    }

    /** Without layers there is no override class and no order between classes to rely on: what comes in is merged with all of the styles, into the one class. */
    const getMerged = (
      props: Record<string, unknown>,
      theme: unknown,
      extras: readonly ClassValue[]
    ) => cache.css(...resolveAll(list, props, theme), ...extras)

    const readClassName: Styler['getClassName'] = (props, extra, theme) => {
      const extras = Array.isArray(extra) ? extra : [extra]
      const hasExtras = extras.some(Boolean)
      if (hasExtras && !cache.hasLayers) return getMerged(props, theme, extras)
      const own = getOwn(getPlan(props, theme), props, theme)
      if (!hasExtras) return own
      // The override class takes the labels of the component, so that it can be told from the others,
      // and an engine class given in `className` adds its own after them; one sheet entry given alone is
      // used as it is.
      const overrides = cache.cssWith(
        { layer: 'overrides', label: fullLabel || undefined },
        ...extras
      )
      return [own, overrides].filter(Boolean).join(' ')
    }
    const readHeldClass: Styler['getHeldClass'] = (props, extra, theme) => {
      const extras: readonly ClassValue[] = Array.isArray(extra) ? extra : [extra]
      if (!extras.some(isPlainStyle)) {
        return { className: readClassName(props, extras, theme), hold: undefined }
      }
      if (!cache.hasLayers) return cache.cssHeld({}, ...resolveAll(list, props, theme), ...extras)
      const own = getOwn(getPlan(props, theme), props, theme)
      const overrides = cache.cssHeld(
        { layer: 'overrides', label: fullLabel || undefined },
        ...extras
      )
      return {
        className: [own, overrides.className].filter(Boolean).join(' '),
        hold: overrides.hold,
      }
    }
    // A styled component attaches its element to the live values it reads: a value in its styles is not a
    // reader that the engine cannot see (`../theme/liveValue.md`).
    return {
      styles: list,
      isDynamic: hasFunction,
      getClassName: (props, extra, theme) =>
        readAsAttached(() => readClassName(props, extra, theme)),
      getHeldClass: (props, extra, theme) =>
        readAsAttached(() => readHeldClass(props, extra, theme)),
    }
  }
}
