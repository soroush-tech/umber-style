import {
  type Condition,
  createNoAttributeGuard,
  createNoSchemeGuard,
  createScopeRule,
  DEFAULT_SCOPE_ATTRIBUTE,
  DEFAULT_SCOPING,
  getBoundaryClass,
  getSchemeClass,
  readCondition,
  type SchemeName,
  type Scoping,
  type ThemeSetScope,
} from './scope'
import { type CompileContext, toDeclarations } from './declarations'
import { orderBreakpoints } from './breakpointOrder'
import { isStyleObject, type StyleObject } from './mergeStyles'
import { type CachePlugin, ConditionalDeclarations } from './plugins'
import { conditionSelector, prefixSelector, resolveSelector, suffixSelector } from './selectors'
import { readState, STATE_SELECTORS } from './state'

/**
 * The rules of `value` for the elements below `start`, down to the elements that match `limits`: one
 * `@scope` rule, or, without `hasScope`, the plain descendant selector (which does not stop at a limit).
 */
function compileScoped(
  selector: string,
  value: StyleObject,
  context: CompileContext,
  start: string,
  limits: string
): string[] {
  if (!context.scoping.hasScope) {
    return compileStyle(prefixSelector(selector, `:where(${start}) `), value, context)
  }
  const rules = compileStyle(selector, value, context)
  return rules.length > 0 ? [createScopeRule(start, limits, rules)] : []
}

/** The rules of a name's fallback when no system is known: `guarded` for the default name, none for any other. */
function readDefaultFallback(guarded: string[], isDefault: boolean): string[] {
  return isDefault ? guarded : []
}

/**
 * The rules under an element marked `system` (chosen under a named default, where the device's scheme decides
 * which theme shows): for each preference whose theme `isShown` takes, the rule of the elements below the
 * mark, inside that media query. None where no element is marked.
 */
function compileMarked(
  selector: string,
  value: StyleObject,
  context: CompileContext,
  themeSet: ThemeSetScope | undefined,
  isShown: (name: string) => boolean,
  limit: string
): string[] {
  if (themeSet?.follow === undefined) return []
  const { attribute, follow } = themeSet
  const rules = compileScoped(selector, value, context, `[${attribute}="system"]`, limit).join('')
  const queries = [
    ...(isShown(follow.dark) ? ['(prefers-color-scheme: dark)'] : []),
    ...(isShown(follow.light) ? ['not (prefers-color-scheme: dark)'] : []),
  ]
  return rules === '' ? [] : queries.map((query) => `@media ${query}{${rules}}`)
}

/**
 * The rules of "the nearest switch shows the theme `name`": the elements below the nearest element that
 * has the attribute with that name. With no attribute above, the page shows its default: the rule of the
 * name that the default is (or, for `'system'`, that the system's color scheme picks), when the page's
 * set is known.
 */
function compileName(
  selector: string,
  name: string,
  value: StyleObject,
  context: CompileContext,
  themeSet: ThemeSetScope | undefined
): string[] {
  const attribute = themeSet?.attribute ?? DEFAULT_SCOPE_ATTRIBUTE
  const scoped = compileScoped(
    selector,
    value,
    context,
    `[${attribute}="${name}"]`,
    `[${attribute}]`
  )
  if (themeSet === undefined) return scoped
  const guarded = compileStyle(
    suffixSelector(selector, createNoAttributeGuard(attribute)),
    value,
    context
  )
  const { system, defaultName } = themeSet
  // The theme CSS shows the light choice by default and the dark choice under the dark preference.
  const queries = [
    ...(name === system?.dark ? ['(prefers-color-scheme: dark)'] : []),
    ...(name === system?.light ? ['not (prefers-color-scheme: dark)'] : []),
  ]
  const fallback =
    system === undefined
      ? readDefaultFallback(guarded, name === defaultName)
      : queries.map((query) => `@media ${query}{${guarded.join('')}}`)
  const marked = compileMarked(
    selector,
    value,
    context,
    themeSet,
    (shown) => shown === name,
    `[${attribute}]`
  )
  return guarded.length > 0 ? [...scoped, ...fallback, ...marked] : scoped
}

/**
 * The rules of "the nearest color scheme is `scheme`": from the nearest scheme marker, and, in a page with
 * a theme set, from the nearest element whose attribute names a theme of that scheme. With no marker and
 * no attribute above, the page shows its default (a name's scheme), or the system preference decides.
 */
function compileScheme(
  selector: string,
  scheme: SchemeName,
  value: StyleObject,
  context: CompileContext,
  themeSet: ThemeSetScope | undefined
): string[] {
  const { prefix } = context.scoping
  const attribute = themeSet?.attribute
  const markers = (['light', 'dark'] as const).map((name) => `.${getSchemeClass(prefix, name)}`)
  const limits = attribute === undefined ? markers : [...markers, `[${attribute}]`]
  const start = `.${getSchemeClass(prefix, scheme)}`
  const scoped = compileScoped(selector, value, context, start, limits.join(','))
  const guard = createNoSchemeGuard(prefix, attribute)
  const guarded = compileStyle(suffixSelector(selector, guard), value, context)
  const query = `@media (prefers-color-scheme: ${scheme}){${guarded.join('')}}`
  if (themeSet === undefined || attribute === undefined) {
    return guarded.length > 0 ? [...scoped, query] : scoped
  }
  const names = Object.keys(themeSet.schemes).filter((name) => themeSet.schemes[name] === scheme)
  const starts = names.map((name) => `[${attribute}="${name}"]`).join(',')
  const named =
    names.length > 0 ? compileScoped(selector, value, context, starts, limits.join(',')) : []
  if (guarded.length === 0) return [...scoped, ...named]
  if (themeSet.system !== undefined) return [...scoped, ...named, query]
  const isDefault =
    themeSet.defaultName !== undefined && themeSet.schemes[themeSet.defaultName] === scheme
  const marked = compileMarked(
    selector,
    value,
    context,
    themeSet,
    (name) => themeSet.schemes[name] === scheme,
    limits.join(',')
  )
  return [...scoped, ...named, ...(isDefault ? guarded : []), ...marked]
}

/** The rules of a condition key: the style applies where the nearest theme, theme name or color scheme is the one named. */
function compileCondition(
  selector: string,
  condition: Condition,
  value: StyleObject,
  context: CompileContext
): string[] {
  const { prefix, themeSet } = context.scoping
  if (condition.kind === 'theme') {
    const limit = `.${getBoundaryClass(prefix)}`
    return compileScoped(selector, value, context, `.${condition.id}`, limit)
  }
  if (condition.kind === 'name')
    return compileName(selector, condition.name, value, context, themeSet)
  return compileScheme(selector, condition.scheme, value, context, themeSet)
}

/**
 * The rules of the nested style `value` under `key`: a condition scopes them, a state key is the
 * selector of its state (`STATE_SELECTORS`), as if that selector were the key, an at-rule wraps them,
 * any other key is a selector inside `selector`. An at-rule key is written without the spaces at its
 * ends, so two keys that differ only there are two blocks of one query that can sit in one object.
 */
function compileNested(
  selector: string,
  key: string,
  value: StyleObject,
  context: CompileContext
): string[] {
  const condition = readCondition(key)
  if (condition) return compileCondition(selector, condition, value, context)
  const stateName = readState(key)
  const selectorKey = stateName === undefined ? key : STATE_SELECTORS[stateName]
  if (!selectorKey.startsWith('@')) {
    return compileStyle(resolveSelector(selector, selectorKey), value, context)
  }
  return compileStyle(selector, value, context).map((rule) => `${key.trim()}{${rule}}`)
}

/**
 * The rules of the declarations that plugins put under conditions: one rule for each condition, its
 * selector with the condition (`.a:dir(rtl)`), then, for each plugin with a fallback, the declarations of
 * its default condition in the rule of `selector` itself, inside the fallback's at-rule, once for each text.
 */
function toConditionalRules(
  selector: string,
  byCondition: ReadonlyMap<string, string>,
  handlers: readonly CachePlugin[],
  plugins: readonly CachePlugin[]
): string[] {
  const rules: string[] = []
  for (const [condition, declarations] of byCondition) {
    rules.push(`${conditionSelector(selector, condition)}{${declarations}}`)
  }
  for (const { conditions, fallback } of [...plugins, ...handlers]) {
    const declarations = conditions && fallback ? byCondition.get(conditions[0]) : undefined
    if (declarations === undefined) continue
    const rule = `${fallback}{${selector}{${declarations}}}`
    if (!rules.includes(rule)) rules.push(rule)
  }
  return rules
}

/** The rules of `style` for `selector`, with the options of `context`. */
export function compileStyle(
  selector: string,
  style: StyleObject,
  context: CompileContext
): string[] {
  let declarations = ''
  const nested: string[] = []
  const { plugins } = context
  // Declarations under a condition are written in rules of their own; a step of an animation writes one.
  const conditional = context.condition === undefined ? new ConditionalDeclarations() : undefined

  for (const key of orderBreakpoints(Object.keys(style))) {
    const value = style[key]
    if (key === 'label' || value === null || value === undefined || value === false) continue
    if (isStyleObject(value)) {
      for (const rule of compileNested(selector, key, value, context)) nested.push(rule)
    } else declarations += toDeclarations(key, value, style, selector, context, conditional)
  }

  if (conditional?.declarations === undefined) {
    return declarations ? [`${selector}{${declarations}}`, ...nested] : nested
  }
  const own = declarations ? [`${selector}{${declarations}}`] : []
  const rules = toConditionalRules(
    selector,
    conditional.declarations,
    conditional.handlers,
    plugins ?? []
  )
  return [...own, ...rules, ...nested]
}

/**
 * The flat CSS rules of `style` for `selector`; without `hasColorFallbacks` an `alpha()` result is
 * written as its mix alone. A `when()` or `whenScheme()` key becomes a scoped rule, written as
 * `scoping` says, and a `state()` key the rule of its selector. With `hasValueRepair` the string forms of token maths that are never valid CSS
 * (`var(--x)1F`, `-var(--x)`, `var(--x)ms`) are rewritten in each value.
 */
export function compileRules(
  selector: string,
  style: StyleObject,
  hasColorFallbacks = true,
  scoping: Scoping = DEFAULT_SCOPING,
  hasValueRepair = false
): string[] {
  return compileStyle(selector, style, { hasColorFallbacks, hasValueRepair, scoping })
}

/**
 * `compileRules` with every option in `context`: with `hasValueRepair`, the unit of a reference is read
 * from `readValue`, and what is left as it is reported to `report`; with `hasVendorPrefixes`, each
 * declaration of `PREFIXED_FORMS` is written after its prefixed forms. `compileRules` writes none.
 */
export function compileStyleRules(
  selector: string,
  style: StyleObject,
  context: CompileContext
): string[] {
  return compileStyle(selector, style, context)
}
