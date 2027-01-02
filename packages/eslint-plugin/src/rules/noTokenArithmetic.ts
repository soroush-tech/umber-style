import type { Scope } from 'eslint'
import { unwrap } from '../ast'
import type { Node } from '../ast'
import { createRule } from '../createRule'
import { findVariable } from '../findImport'
import { listedRealParts } from '../isUmberSource'
import { callImport, isStyledResult, umberCallName } from '../umberCalls'
import { createCallFix } from '../unitHelpers'
import type { CalcHelper } from '../unitHelpers'

/** What the rule reads of the nodes of an expression, of a function and of its parameters. */
interface Loose {
  type: string
  name?: string
  value?: unknown
  operator?: string
  left?: Loose
  right?: Loose
  argument?: Loose
  object?: Loose
  property?: Loose
  computed?: boolean
  key?: Loose
  params?: Loose[]
  properties?: Loose[]
  parent?: Loose
  tag?: Loose
  quasi?: Loose
  callee?: Loose
  arguments?: Loose[]
  quasis?: Loose[]
  expressions?: Loose[]
}

/**
 * Where a name is the theme: `theme` itself (a parameter of the function of a sheet, of `keyframes`,
 * of `globalStyles`, or one destructured from the props), or `props`, whose `theme` member is.
 */
type Root = 'theme' | 'props'

/** A parameter that holds the theme, and the style call its function was given to (where the import of the helpers is read). */
interface Held {
  root: Root
  call: Node
}

/** The functions of the engine that give their function the theme as the first argument. */
const THEME_CALLS = new Set(['StyleSheet.create', 'keyframes', 'globalStyles'])

/** The parts of a theme that keep their real values on the web (`asIs` by default): numbers, not references. The `realParts` setting adds more. */
const REAL_PARTS = new Set(['breakpoints', 'components'])

/** The nodes a function can sit in on its way to the call that takes it: a style object, a list, a choice, a template. */
const PASSING = new Set([
  'ObjectExpression',
  'Property',
  'ArrayExpression',
  'ConditionalExpression',
  'LogicalExpression',
  'TemplateLiteral',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'ParenthesizedExpression',
])

/** The nodes that give the value of a calculation in them as their own, on its way to a template. */
const GIVING = new Set([
  'ArrowFunctionExpression',
  'ConditionalExpression',
  'LogicalExpression',
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
])

/** The helper of a binary operator (`%` has none). */
const BINARY_HELPERS: Record<string, CalcHelper | undefined> = {
  '*': 'multiply',
  '/': 'divide',
  '-': 'subtract',
  '+': 'add',
}

/** The operators the rule reads. */
const OPERATORS = new Set(['*', '/', '-', '+', '%'])

/** The names a pattern binds: `theme`, `{ space, radii: r }`, `{ theme = fallback }`. */
function boundNames(pattern: Loose): string[] {
  if (pattern.type === 'Identifier') return [pattern.name as string]
  if (pattern.type === 'AssignmentPattern') return boundNames(pattern.left as Loose)
  return (pattern.properties as Loose[]).flatMap((property) =>
    property.type === 'RestElement'
      ? boundNames(property.argument as Loose)
      : boundNames(property.value as Loose)
  )
}

/** The value of the property `theme` of an object pattern: `({ theme: t, tone })` gives `t`. */
function themeOfProps(pattern: Loose): Loose | null {
  for (const property of pattern.properties as Loose[]) {
    const { key } = property
    if (property.type === 'Property' && !property.computed && key?.name === 'theme') {
      return property.value as Loose
    }
  }
  return null
}

/** The property a member reads, as text: `space` of `.space`, `1` of `[1]`, `null` for a computed name. */
function keyOf(member: Loose): string | null {
  const property = member.property as Loose
  if (!member.computed) return property.name as string
  return property.type === 'Literal' ? String(property.value) : null
}

/** Whether `node` is a number written in the file: `2`, `0.5`. */
function isNumber(node: Loose): boolean {
  return node.type === 'Literal' && typeof node.value === 'number'
}

/**
 * What a suggestion replaces for the calculation `node`. A helper gives a length with its unit, so a template
 * of the calculation and `px` alone is replaced whole, and where other text of a template touches it
 * (`-${...}`, `${...}rem`) there is nothing to replace: `null`.
 */
function findReplaced(node: Node): Node | null {
  let child = node as unknown as Loose
  let parent = child.parent as Loose
  while (GIVING.has(parent.type)) {
    child = parent
    parent = child.parent as Loose
  }
  if (parent.type !== 'TemplateLiteral') return node
  const index = (parent.expressions as Loose[]).indexOf(child)
  const texts = (parent.quasis as Loose[]).map((quasi) => (quasi.value as { raw: string }).raw)
  const isWhole = texts.length === 2 && texts[0] === '' && texts[1] === 'px'
  const isTagged = parent.parent?.type === 'TaggedTemplateExpression'
  if (isWhole && !isTagged && child === (node as unknown as Loose)) return parent as unknown as Node
  const isTouched =
    /[\w.+-]$/.test(texts[index] as string) || /^[\w%.]/.test(texts[index + 1] as string)
  return isTouched ? null : node
}

/**
 * `no-token-arithmetic`: arithmetic (`*`, `/`, `-`, `%`, `+` with a number, a unary `-`) on a token of
 * the theme in a style function: `theme.space[1] * 2`. On the web the style function is given the
 * theme as references (`var(--space-1)`), so the result is `NaN`. `multiply()`, `divide()`,
 * `subtract()`, `add()` and `negate()` take a token on both platforms.
 */
export const noTokenArithmetic = createRule({
  name: 'no-token-arithmetic',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not do arithmetic on a theme token in a style function: on the web it is a CSS variable; use multiply(), divide(), subtract(), add() or negate()',
    },
    hasSuggestions: true,
    schema: [],
    messages: {
      arithmetic:
        '{{token}} is a CSS variable in a style function on the web, so {{operator}} on it gives {{result}}; use {{helper}}(), which takes a token on both platforms.',
      noHelper:
        '{{token}} is a CSS variable in a style function on the web, so % on it gives NaN; the helpers (add, subtract, multiply, divide, negate) have no remainder.',
      useHelper: 'Write {{call}}.',
    },
  },
  create(context) {
    const { sourceCode } = context
    /** The parts whose values are real numbers: the default ones and those of the `realParts` setting. */
    const realParts = new Set([...REAL_PARTS, ...listedRealParts(context)])
    /** The parameters of the style functions of the file that hold the theme, or the props with it. */
    const held = new Map<Scope.Variable, Held>()

    /** The call that takes `fn` as an argument or in a template, and what it gives its function. */
    const styleCall = (fn: Node): Held | null => {
      let child = fn as unknown as Loose
      let parent = child.parent
      while (parent && PASSING.has(parent.type)) {
        child = parent
        parent = child.parent
      }
      const isArgument = parent?.type === 'CallExpression' && parent.callee !== child
      const isInterpolation = parent?.type === 'TaggedTemplateExpression' && parent.tag !== child
      if (!parent || !(isArgument || isInterpolation)) return null
      const call = parent as unknown as Node
      if (isStyledResult(context, call)) return { call, root: 'props' }
      const isThemeCall = isArgument && THEME_CALLS.has(umberCallName(context, call) ?? '')
      return isThemeCall ? { call, root: 'theme' } : null
    }

    /** Holds the names a style function binds for its theme. */
    const hold = (fn: Node, found: Held, root: Root, names: string[]) => {
      const scope = sourceCode.getScope(fn)
      for (const name of names) {
        held.set(findVariable(scope, name) as Scope.Variable, { call: found.call, root })
      }
    }

    /** The style call of the function that gave `operand` its theme, when `operand` is a member of one of its tokens. */
    const tokenCall = (operand: Loose): Node | null => {
      const path: (string | null)[] = []
      let current = unwrap(operand as unknown as Node) as unknown as Loose
      while (current.type === 'MemberExpression') {
        path.unshift(keyOf(current))
        current = unwrap(current.object as unknown as Node) as unknown as Loose
      }
      if (current.type !== 'Identifier') return null
      const scope = sourceCode.getScope(current as unknown as Node)
      const variable = findVariable(scope, current.name as string)
      const found = variable ? held.get(variable) : undefined
      if (!found || (found.root === 'props' && path.shift() !== 'theme') || path.length === 0) {
        return null
      }
      const isReal = realParts.has(path[0] as string) || path.at(-1) === 'length'
      return isReal ? null : found.call
    }

    /** The text of `node` as an argument. */
    const text = (node: Loose) => sourceCode.getText(node as unknown as Node)

    /** The arguments of `helper` for the operands `a` and `b`, `null` where no call writes the same: `multiply` and `divide` take a number as the second argument, so the token is the first. */
    const calcArgs = (
      helper: CalcHelper,
      [a, b]: [Loose, Loose],
      [aIsToken, bIsToken]: [boolean, boolean]
    ): string | null => {
      if (helper === 'multiply') {
        if (aIsToken && bIsToken) return null
        const [token, other] = aIsToken ? [a, b] : [b, a]
        return `${text(token)}, ${text(other)}`
      }
      if (helper === 'divide' && !(aIsToken && !bIsToken)) return null
      return `${text(a)}, ${text(b)}`
    }

    /** The suggestion that writes `helper(args)`: none without arguments, in a template whose text touches the call, or where the name of the helper is another binding. */
    const suggestion = (node: Node, call: Node, helper: CalcHelper, args: string | null) => {
      const replaced = findReplaced(node)
      if (args === null || replaced === null) return []
      const fix = createCallFix(context, callImport(context, call), replaced, helper, args)
      return fix ? [{ messageId: 'useHelper', data: { call: `${helper}(${args})` }, fix }] : []
    }

    const functionListener = (node: Node) => {
      const found = styleCall(node)
      const [first] = (node as unknown as Loose).params as Loose[]
      if (!found || !first) return
      if (found.root === 'theme') {
        hold(node, found, 'theme', boundNames(first))
      } else if (first.type === 'Identifier') {
        hold(node, found, 'props', [first.name as string])
      } else {
        const theme = first.type === 'ObjectPattern' ? themeOfProps(first) : null
        if (theme) hold(node, found, 'theme', boundNames(theme))
      }
    }

    return {
      ArrowFunctionExpression: functionListener,
      FunctionExpression: functionListener,
      BinaryExpression(node) {
        const { operator, left, right } = node as unknown as Loose
        if (!OPERATORS.has(operator as string)) return
        const [a, b] = [left as Loose, right as Loose]
        const [aCall, bCall] = [tokenCall(a), tokenCall(b)]
        const call = aCall ?? bCall
        if (!call) return
        const [tokenSide, otherSide] = aCall ? [a, b] : [b, a]
        // `+` joins text: it is arithmetic only next to a number.
        const other = unwrap(otherSide as unknown as Node) as unknown as Loose
        if (operator === '+' && !isNumber(other)) return
        const token = text(tokenSide)
        const helper = BINARY_HELPERS[operator as string]
        if (!helper) {
          context.report({ node, messageId: 'noHelper', data: { token } })
          return
        }
        const args = calcArgs(helper, [a, b], [!!aCall, !!bCall])
        context.report({
          node,
          messageId: 'arithmetic',
          data: {
            token,
            operator: `\`${operator}\``,
            result: operator === '+' ? 'text, not a length' : 'NaN',
            helper,
          },
          suggest: suggestion(node, call, helper, args),
        })
      },
      UnaryExpression(node) {
        const { operator, argument } = node as unknown as Loose
        const call = operator === '-' ? tokenCall(argument as Loose) : null
        if (!call) return
        const token = text(argument as Loose)
        context.report({
          node,
          messageId: 'arithmetic',
          data: { token, operator: '`-`', result: 'NaN', helper: 'negate' },
          suggest: suggestion(node, call, 'negate', token),
        })
      },
    }
  },
})
