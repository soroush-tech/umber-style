import type { Rule } from 'eslint'
import { createRule } from '../createRule'

/** The entries that are deprecated: where each is removed, and what to import instead. */
const DEPRECATED: Record<string, { replacement: string; until: string }> = {
  '@umber-style/react/next': { replacement: '@umber-style/next', until: '1.0' },
}

/** What the rule reads of a node that has a source: the string literal that names the module. */
interface WithSource {
  source?: { type: string; value?: unknown; raw?: string } | null
}

/**
 * `no-deprecated-imports`: an import, a re-export or a dynamic `import()` of an entry that is deprecated
 * (listed in `DEPRECATED`), with a fix that writes the replacement. The entry still works until it goes.
 */
export const noDeprecatedImports = createRule({
  name: 'no-deprecated-imports',
  meta: {
    type: 'problem',
    docs: {
      description: 'Do not import a deprecated entry of UmberStyle: import its replacement',
    },
    fixable: 'code',
    schema: [],
    messages: {
      deprecatedImport:
        '{{entry}} is deprecated and removed in {{until}}; import from {{replacement}} instead.',
    },
  },
  create(context) {
    const check = (node: Rule.Node) => {
      const { source } = node as unknown as WithSource
      if (!source || source.type !== 'Literal' || typeof source.value !== 'string') return
      if (!Object.hasOwn(DEPRECATED, source.value)) return
      const entry = source.value
      const { replacement, until } = DEPRECATED[entry]!
      const quote = source.raw![0]!
      context.report({
        node: source as unknown as Rule.Node,
        messageId: 'deprecatedImport',
        data: { entry, until, replacement },
        fix: (fixer) =>
          fixer.replaceText(source as unknown as Rule.Node, `${quote}${replacement}${quote}`),
      })
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    }
  },
})
