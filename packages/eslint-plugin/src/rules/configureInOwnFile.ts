import type { Rule } from 'eslint'
import { importedName } from '../ast'
import type { Node, NodeOf } from '../ast'
import { createRule } from '../createRule'
import { findImport, findVariable } from '../findImport'

const RUNTIME = '@umber-style/vite-react/runtime'
const CLIENT = 'react-dom/client'
const ROOTS = new Set(['createRoot', 'hydrateRoot'])

/**
 * Whether `callee` is `createRoot` or `hydrateRoot` of `react-dom/client`: a named import, renamed
 * too, or a member of its default or namespace import.
 */
function isRootFunction(context: Rule.RuleContext, callee: Node): boolean {
  const member = callee.type === 'MemberExpression' && !callee.computed ? callee : null
  const object = (member ? member.object : callee) as Node
  if (object.type !== 'Identifier') return false
  const definition = findVariable(context.sourceCode.getScope(object), object.name)?.defs[0]
  if (definition?.type !== 'ImportBinding') return false
  const declaration = definition.parent as NodeOf<'ImportDeclaration'>
  if (declaration.source.value !== CLIENT) return false
  const specifier = definition.node as NodeOf<
    'ImportSpecifier' | 'ImportNamespaceSpecifier' | 'ImportDefaultSpecifier'
  >
  if (specifier.type === 'ImportSpecifier') return !member && ROOTS.has(importedName(specifier))
  return member !== null && ROOTS.has((member.property as NodeOf<'Identifier'>).name)
}

/**
 * `configure-in-own-file`: a file that calls `compiled()` of `@umber-style/vite-react/runtime` and
 * `createRoot` or `hydrateRoot`. `umber()` runs the module of `compiled()` in Node during
 * `vite build`, where there is no `document` to mount in.
 */
export const configureInOwnFile = createRule({
  name: 'configure-in-own-file',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not call compiled() in a file that calls createRoot or hydrateRoot: move configure() to a file of its own',
    },
    schema: [],
    messages: {
      ownFile:
        'compiled() and createRoot or hydrateRoot are in one file: umber() runs the module of compiled() in Node in vite build, where there is no document. Move configure() to a file of its own and import it first in this one.',
    },
  },
  create(context) {
    let compiledCall: Node | undefined
    let hasRoot = false

    return {
      CallExpression(node) {
        const callee = node.callee as Node
        const found = findImport(context, callee)
        if (found?.source === RUNTIME && found.imported === 'compiled') compiledCall ??= node
        hasRoot ||= isRootFunction(context, callee)
      },
      'Program:exit'() {
        if (compiledCall && hasRoot) context.report({ node: compiledCall, messageId: 'ownFile' })
      },
    }
  },
})
