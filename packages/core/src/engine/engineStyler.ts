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
import { createInputMemo, joinLabels, type Watch, type WebStyleObject } from '../style'
import type { StyleFunction, StyleInput, StyleResult } from '../types'
import { isSameView, readAsAttached } from '../theme'
import { checkStyleResult } from './engineChecks'
import type { Styler } from './engineTypes'
import {
  createPlanStamp,
  isCompiled,
  type PlannedOptions,
  readPlanBase,
  registerLater,
} from './knownPlan'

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
  /** Whether a component remembers what its style functions gave for the input they read, unless its own option says otherwise (`EngineOptions.hasInputMemo`). */
  hasInputMemo: boolean
  /** What wraps the theme that a style function gets, under a label (`Engine.guardTheme`). */
  guardView: (view: object, label: string) => object
  /** The tokens of the base theme; throws while there is none. */
  readTokens: () => { refs: unknown }
  /** Warns once for each key, in development. */
  warn: (key: string, message: string) => void
}

/** The `createStyler` of an engine. */
export function createStylerFactory(context: StylerContext) {
  const { cache, isChecked, isBaseSplit, hasInputMemo, guardView, readTokens, warn } = context
  // The stamp that the plan of a build must have: one for the bases that read no theme, and one for each view.
  let plainStamp: string | undefined
  const viewStamps = new WeakMap<object, { stamp: string | undefined }>()
  const readStamp = (view: object | undefined): string | undefined => {
    if (view === undefined) return (plainStamp ??= createPlanStamp(cache))
    let known = viewStamps.get(view)
    if (known === undefined) {
      // A build knows the base theme alone; a view of other token values is the same view.
      const readRefs = () => {
        const { refs } = readTokens()
        return isSameView(view, refs) ? refs : undefined
      }
      known = { stamp: createPlanStamp(cache, readRefs) }
      viewStamps.set(view, known)
    }
    return known.stamp
  }
  return (
    stylerOptions: PlannedOptions,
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
      theme: unknown,
      watch?: Watch
    ): StyleResult[] => {
      let argument: Record<string, unknown> | undefined
      return source.map((style) => {
        if (typeof style !== 'function') return style
        if (argument === undefined) {
          const made = createStyleArgument(
            props,
            guardView((theme ?? readTokens().refs) as object, label),
            isChecked
          )
          argument = watch ? watch(made) : made
        }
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

    /**
     * The plan that a build made for the component, when it is the one `getFixed` or `makePlan` would make: the
     * engine and what the base reads of `view` are those of the build, and the CSS files hold its classes.
     * With the checks there is none, as they read every style.
     */
    const { knownPlan } = stylerOptions
    const findKnownPlan = (view?: object): Plan | undefined => {
      if (knownPlan === undefined || isChecked) return undefined
      const { stamp, leading, propsFrom } = knownPlan
      const { styles: base, isThemed } = readPlanBase(list, propsFrom)
      if (stamp !== readStamp(isThemed ? view : undefined)) return undefined
      const classes = leading.split(' ')
      if (!isCompiled(cache, classes)) return undefined
      const baseClass = classes.at(-1) as string
      registerLater(cache, baseClass, () =>
        cache.css(
          ...(resolveAll(base, {}, view) as WebStyleObject[]),
          ...(hasFunction ? labels : [])
        )
      )
      if (classes.length > 1) {
        registerLater(cache, classes[0], () => cache.css(...(inherited as WebStyleObject[])))
      }
      const propsStyles = propsFrom === undefined ? [] : [...labels, ...list.slice(propsFrom)]
      return { baseClass, leading, propsStyles }
    }

    // Without `hasBaseClass`, or without any function, the split does not depend on the theme: the whole
    // list is the base when it has no function, and the props part when it has one.
    let fixed: Plan | undefined
    const getFixed = (): Plan => {
      if (fixed) return fixed
      fixed = hasFunction ? undefined : findKnownPlan()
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
        plan = findKnownPlan(view) ?? makePlan(props, view)
        plans.set(view, plan)
      }
      return plan
    }

    /** What the input memo keeps for one input: the classes of the render, and the props class among them. */
    interface Own {
      className: string
      second: string
    }
    const warnStale = (readNames: string) => {
      const message = `A style function${ownerName} read something besides its props and the theme (props it read: ${readNames}): with the input memo on, it would keep an old style. Make it a function of its props and its theme alone, or turn the memo off for the component (inputMemo: false).`
      warn(message, message)
    }
    // The memo of what the style functions gave for the props they read and the theme (`../style/inputMemo.md`):
    // the component's own option, else the engine's. A class that the cache has forgotten (a held one that was
    // released) is made again. With the checks it never answers: it runs the functions and says so, once, when
    // what they gave is not what it kept.
    const memo =
      hasFunction && (stylerOptions.inputMemo ?? hasInputMemo)
        ? createInputMemo<Own>({
            isValid: ({ second }) => second === '' || cache.registered.has(second),
            isSame: (first, second) => first.className === second.className,
            onStale: isChecked ? warnStale : undefined,
          })
        : undefined

    /** The classes of the styles: the base, then the props class that is made after it. */
    const getOwnPlain = (plan: Plan, props: Record<string, unknown>, theme: unknown) => {
      const { baseClass, leading, propsStyles } = plan
      if (propsStyles.length === 0) return leading
      const second = cache.cssWith({ after: baseClass }, ...resolveAll(propsStyles, props, theme))
      return [leading, second].filter(Boolean).join(' ')
    }

    /** `getOwnPlain` through the memo: the classes it kept for the props that were read and the theme, else made and kept. */
    const rememberOwn =
      (kept: NonNullable<typeof memo>) =>
      (plan: Plan, props: Record<string, unknown>, theme: unknown) => {
        const { baseClass, leading, propsStyles } = plan
        if (propsStyles.length === 0) return leading
        const view = theme ?? readTokens().refs
        const known = kept.recall(props, view)
        if (known !== undefined) return known.className
        return kept.record(props, view, (watch) => {
          const resolved = resolveAll(propsStyles, props, theme, watch)
          const second = cache.cssWith({ after: baseClass }, ...resolved)
          return { className: [leading, second].filter(Boolean).join(' '), second }
        }).className
      }

    // Chosen once for the component: one function holding both paths makes V8 allocate the context of the
    // memo's closure on every call, memo or no memo, so a render with the memo off would cost more than it
    // did before the memo existed (#277).
    const getOwn = memo === undefined ? getOwnPlain : rememberOwn(memo)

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
