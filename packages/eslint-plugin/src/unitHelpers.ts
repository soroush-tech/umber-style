import type { Rule } from 'eslint'
import { importedName } from './ast'
import type { Node } from './ast'
import { findVariable } from './findImport'
import type { ImportedName } from './findImport'
import { isUmberSource, listedSources } from './isUmberSource'

/** The unit helpers a fix writes: `px(4)`, `rem(1.5)`, `em(-0.05)`, `ms(150)`, `s(0.2)`. */
export type UnitHelper = 'px' | 'rem' | 'em' | 'ms' | 's'

/** The helpers of the arithmetic of the engine: `multiply(theme.space[1], 2)`. */
export type CalcHelper = 'add' | 'subtract' | 'multiply' | 'divide' | 'negate'

/** A helper a fix can write a call of, and import. */
export type CallHelper = UnitHelper | CalcHelper

/** What a helper is called where a file reads it, from an import it already has. */
function findLocalName(context: Rule.RuleContext, helper: CallHelper): string | null {
  const listed = listedSources(context)
  for (const statement of context.sourceCode.ast.body) {
    if (
      statement.type !== 'ImportDeclaration' ||
      !isUmberSource(statement.source.value as string, listed)
    ) {
      continue
    }
    for (const specifier of statement.specifiers) {
      if (specifier.type === 'ImportSpecifier' && importedName(specifier) === helper) {
        return specifier.local.name
      }
    }
  }
  return null
}

/**
 * The fix that replaces `node` with the call `helper(value)`, and adds what the call needs: nothing if
 * the file already imports the helper from an UmberStyle package (under whatever name), `U.helper` where
 * the API came through a namespace import `U`, and otherwise the helper in the import it came with.
 * `null` where the fix is not safe: the name of the helper is another binding of the file.
 */
export function createCallFix(
  context: Rule.RuleContext,
  api: ImportedName,
  node: Node,
  helper: CallHelper,
  value: string
): Rule.ReportFixer | null {
  const existing = findLocalName(context, helper)
  const { specifier } = api
  const isAdded = existing === null && specifier.type === 'ImportSpecifier'
  if (isAdded && findVariable(context.sourceCode.getScope(node), helper)) return null
  const namespaced =
    specifier.type === 'ImportNamespaceSpecifier' ? `${specifier.local.name}.${helper}` : helper
  const callee = existing ?? namespaced
  return (fixer) => {
    const fixes = [fixer.replaceText(node, `${callee}(${value})`)]
    if (isAdded) {
      const named = api.declaration.specifiers.filter((each) => each.type === 'ImportSpecifier')
      fixes.push(fixer.insertTextAfter(named[named.length - 1], `, ${helper}`))
    }
    return fixes
  }
}
