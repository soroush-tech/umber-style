import {
  type Condition,
  createNoSchemeGuard,
  createScopeRule,
  DEFAULT_SCOPING,
  getBoundaryClass,
  getSchemeClass,
  readCondition,
  type Scoping,
} from './scope'
import { type CompileContext, toDeclarations } from './declarations'
import { isStyleObject, type StyleObject } from './mergeStyles'
import { prefixSelector, resolveSelector, suffixSelector } from './selectors'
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

/** The rules of a condition key: the style applies where the nearest theme, or the nearest color scheme, is the one named. */
function compileCondition(
  selector: string,
  condition: Condition,
  value: StyleObject,
  context: CompileContext
): string[] {
  const { prefix } = context.scoping
  if (condition.kind === 'theme') {
    const limit = `.${getBoundaryClass(prefix)}`
    return compileScoped(selector, value, context, `.${condition.id}`, limit)
  }
  const limits = (['light', 'dark'] as const).map((name) => `.${getSchemeClass(prefix, name)}`)
  const start = `.${getSchemeClass(prefix, condition.scheme)}`
  const scoped = compileScoped(selector, value, context, start, limits.join(','))
  // With no scheme marker above, the system preference decides.
  const guard = createNoSchemeGuard(prefix)
  const guarded = compileStyle(suffixSelector(selector, guard), value, context)
  const query = `@media (prefers-color-scheme: ${condition.scheme}){${guarded.join('')}}`
  return guarded.length > 0 ? [...scoped, query] : scoped
}

/**
 * The rules of the nested style `value` under `key`: a condition scopes them, a state key is the
 * selector of its state (`STATE_SELECTORS`), as if that selector were the key, an at-rule wraps them,
 * any other key is a selector inside `selector`.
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
  return compileStyle(selector, value, context).map((rule) => `${key}{${rule}}`)
}

/** The rules of `style` for `selector`, with the options of `context`. */
export function compileStyle(
  selector: string,
  style: StyleObject,
  context: CompileContext
): string[] {
  let declarations = ''
  const nested: string[] = []

  for (const key of Object.keys(style)) {
    const value = style[key]
    if (key === 'label' || value === null || value === undefined || value === false) continue
    if (isStyleObject(value)) {
      for (const rule of compileNested(selector, key, value, context)) nested.push(rule)
    } else declarations += toDeclarations(key, value, style, selector, context)
  }

  return declarations ? [`${selector}{${declarations}}`, ...nested] : nested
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
