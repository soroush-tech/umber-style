import type { Node } from './ast'

/** What the helpers read of a node and of the nodes around it. */
interface Loose {
  type: string
  name?: string
  id?: Loose | null
  init?: Loose | null
  parent?: Loose
  arguments?: Loose[]
  callee?: Loose
  property?: Loose
}

/** The functions of the syntax tree. */
const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'])

/** The calls that wrap a component and give it back: `memo(function Box() {})`, `forwardRef(...)`. */
const COMPONENT_WRAPPERS = new Set(['memo', 'forwardRef'])

/** The node that holds `node`, `null` for the program. */
export function parentOf(node: Node): Node | null {
  return ((node as unknown as Loose).parent ?? null) as Node | null
}

/** Whether `node` is a function. */
export function isFunction(node: Node): boolean {
  return FUNCTIONS.has(node.type)
}

/** The name of a callee: `useMemo` of `useMemo(...)` and of `React.useMemo(...)`; `null` for any other. */
function calleeName(callee: Loose | undefined): string | null {
  if (callee?.type === 'Identifier') return callee.name as string
  if (callee?.type === 'MemberExpression') return (callee.property as Loose).name as string
  return null
}

/**
 * The name a function is known by: its own (`function Box() {}`), or that of the variable it is the
 * value of, through `memo(...)` and `forwardRef(...)` (`const Box = memo(() => ...)`). `null` for a
 * function with none: a callback, a function that is only passed on.
 */
export function functionName(fn: Node): string | null {
  let current = fn as unknown as Loose
  if (current.id) return current.id.name as string
  let parent = current.parent
  while (
    parent?.type === 'CallExpression' &&
    parent.arguments?.[0] === current &&
    COMPONENT_WRAPPERS.has(calleeName(parent.callee) ?? '')
  ) {
    current = parent
    parent = current.parent
  }
  if (parent?.type !== 'VariableDeclarator' || parent.init !== current) return null
  return parent.id?.type === 'Identifier' ? (parent.id.name as string) : null
}

/** Whether a function is the callback of `useMemo`: styles made there are made once, on purpose. */
export function isUseMemoCallback(fn: Node): boolean {
  const { parent } = fn as unknown as Loose
  return (
    parent?.type === 'CallExpression' &&
    parent.arguments?.[0] === (fn as unknown as Loose) &&
    calleeName(parent.callee) === 'useMemo'
  )
}

/** A name that makes a function a hook: `use` and a capital letter. */
export function isHookName(name: string): boolean {
  return /^use[A-Z]/.test(name)
}

/** A name that makes a function a component, when it returns JSX: a capital letter. */
export function isComponentName(name: string): boolean {
  return /^[A-Z]/.test(name)
}

/** Whether an expression is JSX, or chooses between expressions one of which is: `ok ? <A /> : null`, `a && <A />`. */
export function holdsJsx(node: Node | null | undefined): boolean {
  const { type, consequent, alternate, left, right } = (node ?? {}) as unknown as {
    type?: string
    consequent?: Node
    alternate?: Node
    left?: Node
    right?: Node
  }
  if (type === 'JSXElement' || type === 'JSXFragment') return true
  if (type === 'ConditionalExpression') return holdsJsx(consequent) || holdsJsx(alternate)
  if (type === 'LogicalExpression') return holdsJsx(left) || holdsJsx(right)
  return false
}
