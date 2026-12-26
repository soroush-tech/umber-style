import type { Rule } from 'eslint'
import { importedName } from '../ast'
import type { Node, NodeOf } from '../ast'
import { createRule } from '../createRule'
import { findImport, findVariable } from '../findImport'

const RUNTIMES = new Set([
  '@umber-style/turbopack-next/runtime',
  '@umber-style/vite-react/runtime',
  '@umber-style/vite-vue/runtime',
])
/** The functions of each package that make what an app is mounted with. */
const ROOTS: Readonly<Record<string, ReadonlySet<string>>> = {
  'react-dom/client': new Set(['createRoot', 'hydrateRoot']),
  vue: new Set(['createApp', 'createSSRApp']),
}

/**
 * Whether `callee` is a function of `ROOTS` of the package `source`: a named import, renamed too, or a
 * member of its default or namespace import.
 */
function isRootFunction(context: Rule.RuleContext, callee: Node, source: string): boolean {
  const member = callee.type === 'MemberExpression' && !callee.computed ? callee : null
  const object = (member ? member.object : callee) as Node
  if (object.type !== 'Identifier') return false
  const definition = findVariable(context.sourceCode.getScope(object), object.name)?.defs[0]
  if (definition?.type !== 'ImportBinding') return false
  const declaration = definition.parent as NodeOf<'ImportDeclaration'>
  if (declaration.source.value !== source) return false
  const specifier = definition.node as NodeOf<
    'ImportSpecifier' | 'ImportNamespaceSpecifier' | 'ImportDefaultSpecifier'
  >
  const names = ROOTS[source]
  if (specifier.type === 'ImportSpecifier') return !member && names.has(importedName(specifier))
  return member !== null && names.has((member.property as NodeOf<'Identifier'>).name)
}

/**
 * Whether `node` is an app of `vue`: a call of `createApp` or `createSSRApp`, a chain of methods on one
 * (`createApp(App).use(router)`), or a variable that was initialised with either.
 */
function isVueApp(context: Rule.RuleContext, node: Node): boolean {
  if (node.type === 'Identifier') {
    const definition = findVariable(context.sourceCode.getScope(node), node.name)?.defs[0]
    if (definition?.type !== 'Variable') return false
    const { init } = definition.node
    return Boolean(init) && isVueApp(context, init as Node)
  }
  if (node.type !== 'CallExpression') return false
  const callee = node.callee as Node
  if (isRootFunction(context, callee, 'vue')) return true
  return callee.type === 'MemberExpression' && isVueApp(context, callee.object as Node)
}

/** Whether a call of `callee` mounts the app, or makes what React mounts it with. */
function isMount(context: Rule.RuleContext, callee: Node): boolean {
  if (isRootFunction(context, callee, 'react-dom/client')) return true
  if (callee.type !== 'MemberExpression' || callee.computed) return false
  const { name } = callee.property as NodeOf<'Identifier'>
  return name === 'mount' && isVueApp(context, callee.object as Node)
}

/**
 * `configure-in-own-file`: a file that calls `compiled()` of the run time of a package that compiles the
 * app and mounts it. `umber()` of a Vite plugin, and `withUmber()` of Next.js, run the module of
 * `compiled()` in Node during the build, where there is no `document` to mount in.
 */
export const configureInOwnFile = createRule({
  name: 'configure-in-own-file',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not call compiled() in a file that mounts the app: move configure() to a file of its own',
    },
    schema: [],
    messages: {
      ownFile:
        'compiled() and the code that mounts the app are in one file: the build runs the module of compiled() in Node, where there is no document. Move configure() to a file of its own and import it first in this one.',
    },
  },
  create(context) {
    let compiledCall: Node | undefined
    let hasMount = false

    return {
      CallExpression(node) {
        const callee = node.callee as Node
        const found = findImport(context, callee)
        if (found && RUNTIMES.has(found.source) && found.imported === 'compiled') {
          compiledCall ??= node
        }
        hasMount ||= isMount(context, callee)
      },
      'Program:exit'() {
        if (compiledCall && hasMount) context.report({ node: compiledCall, messageId: 'ownFile' })
      },
    }
  },
})
