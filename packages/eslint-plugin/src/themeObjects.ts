import type { Rule } from 'eslint'
import { asObject, propertyName, unwrap } from './ast'
import type { Node, NodeOf } from './ast'
import { findImport, findVariable } from './findImport'
import type { ImportedName } from './findImport'

/** A theme object in the file, with the import of the API it was given to. */
export interface ThemeSite {
  theme: NodeOf<'ObjectExpression'>
  api: ImportedName
}

/** The functions whose first argument is a theme. */
const THEME_FUNCTIONS = new Set(['defineTheme', 'createTheme', 'createStyle'])

/** The keys of the options of `configure` that hold a theme: `serverTheme` and its older name. */
const THEME_OPTIONS = new Set(['serverTheme', 'theme'])

/** What the opening tag of JSX is: its name, and the attributes it has. */
interface OpeningElement {
  name: Node
  attributes: { type: string; name: { name: unknown }; value: { expression?: Node } | null }[]
}

/**
 * `node` as an object expression: the object itself, or the `const` of this file that holds it (one
 * level of indirection: a `const` that holds another identifier is not followed).
 */
export function resolveObject(
  context: Rule.RuleContext,
  node: Node | null | undefined
): NodeOf<'ObjectExpression'> | null {
  const inner = node ? unwrap(node) : null
  if (inner?.type !== 'Identifier') return asObject(inner)
  const definition = findVariable(context.sourceCode.getScope(inner), inner.name)?.defs[0]
  if (definition?.type !== 'Variable') return null
  const { node: declarator, parent } = definition
  if (parent.kind !== 'const' || declarator.id.type !== 'Identifier') return null
  return asObject(declarator.init)
}

/** The value of each property of `object` that is one of `names` (all of them when there are none given): a `serverTheme` of the options. */
function valuesOf(object: NodeOf<'ObjectExpression'>, names?: ReadonlySet<string>): Node[] {
  const values: Node[] = []
  for (const property of object.properties) {
    if (property.type !== 'Property') continue
    const name = propertyName(property)
    if (!names || (name !== null && names.has(name))) values.push(property.value)
  }
  return values
}

/**
 * The listeners that find every theme object of a file, once each, and give each to `report`: the
 * first argument of `defineTheme`, `createTheme` and `createStyle`, the `serverTheme` (or `theme`)
 * of the options of `configure`, and the `theme` and the `themes` of a `ThemeProvider`; all from an
 * UmberStyle package. A theme given as a `const` of the file is found at its declaration.
 */
export function findThemes(
  context: Rule.RuleContext,
  report: (site: ThemeSite) => void
): Rule.RuleListener {
  const seen = new WeakSet<object>()
  const add = (node: Node | null | undefined, api: ImportedName) => {
    const theme = resolveObject(context, node)
    if (theme && !seen.has(theme)) {
      seen.add(theme)
      report({ theme, api })
    }
  }
  return {
    CallExpression(node) {
      const api = findImport(context, node.callee)
      if (!api) return
      const [first] = node.arguments
      if (THEME_FUNCTIONS.has(api.imported)) add(first, api)
      if (api.imported === 'configure') {
        const options = resolveObject(context, first)
        if (options) for (const value of valuesOf(options, THEME_OPTIONS)) add(value, api)
      }
    },
    JSXOpeningElement(node: Rule.Node) {
      const { name, attributes } = node as unknown as OpeningElement
      const api = findImport(context, name)
      if (api?.imported !== 'ThemeProvider') return
      for (const attribute of attributes) {
        if (attribute.type !== 'JSXAttribute') continue
        const expression = attribute.value?.expression
        if (attribute.name.name === 'theme') add(expression, api)
        if (attribute.name.name === 'themes') {
          const themes = resolveObject(context, expression)
          if (themes) for (const each of valuesOf(themes)) add(each, api)
        }
      }
    },
  }
}
