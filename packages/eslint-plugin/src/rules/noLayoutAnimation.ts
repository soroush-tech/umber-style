import type { Rule } from 'eslint'
import { asObject, propertyName, unwrap } from '../ast'
import type { Node, NodeOf } from '../ast'
import { createRule } from '../createRule'
import { resolveObject } from '../themeObjects'
import { isStyledResult, umberCallName } from '../umberCalls'

/** The layout properties of CSS that are written as a family: `inset-inline`, `margin-top`, `padding-block`, `max-width`. */
const LAYOUT_FAMILY = /^(?:inset|margin|padding)(?:-|$)|^(?:min|max)-/

/** The layout properties that stand alone. */
const LAYOUT = new Set(['top', 'left', 'right', 'bottom', 'width', 'height'])

/** `minWidth` as `min-width`: a property as CSS writes it. */
function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).toLowerCase()
}

/** Whether a property, in camelCase or kebab-case, is one that changes the layout of the page. */
function isLayoutProperty(name: string): boolean {
  const property = kebab(name)
  return LAYOUT.has(property) || LAYOUT_FAMILY.test(property)
}

/** The layout properties a `transition` value names: every word of it that is one (`width 200ms, opacity 1s`). */
function layoutWords(text: string): string[] {
  return text.split(/[\s,()]+/).filter((word) => word !== '' && isLayoutProperty(word))
}

/** The text of a string literal, or of a template with no expression; `null` for anything else. */
function textOf(node: Node): string | null {
  const value = unwrap(node)
  if (value.type === 'Literal') return typeof value.value === 'string' ? value.value : null
  if (value.type === 'TemplateLiteral' && value.expressions.length === 0) {
    return (value.quasis[0] as NodeOf<'TemplateElement'>).value.raw
  }
  return null
}

/** The blocks of the steps of `keyframes`: the elements of an array, or the value of each property of an object; none for anything else. */
function blocksOf(steps: Node | null): (Node | null)[] {
  if (steps?.type === 'ArrayExpression') return steps.elements
  if (steps?.type !== 'ObjectExpression') return []
  return steps.properties.map((property) => (property.type === 'Property' ? property.value : null))
}

/** The keys of a style that hold a transition. */
const TRANSITION_KEYS = new Set(['transition', 'transitionProperty', 'transition-property'])

/** The declarations of a template: a property and its colon (`top: 0`, `width :`). */
const DECLARATION = /(?<![a-zA-Z-])([a-zA-Z-]+)\s*:/g

/** The transition declarations of a template: the value after `transition:` or `transition-property:`. */
const TRANSITION_DECLARATION = /transition(?:-property)?\s*:\s*([^;}]*)/g

/**
 * `no-layout-animation`: an animation or a transition of a property that changes layout. The browser
 * lays out and paints every frame, and marks the accessibility tree changed. Found in the steps of
 * `keyframes` (the object, the array of blocks and the template), the `property` of `transition()`, and the
 * `transition` and `transitionProperty` of the style given to `styled`, `css` and `StyleSheet.create`.
 */
export const noLayoutAnimation = createRule({
  name: 'no-layout-animation',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Do not animate or transition a layout property (top, left, width, margin, padding...): animate transform instead',
    },
    schema: [],
    messages: {
      layoutAnimation:
        'Animating {{property}} makes the browser lay out and paint every frame; animate transform (translate, scale) instead.',
    },
  },
  create(context) {
    const seen = new Set<string>()
    const report = (node: Node, property: string) => {
      const key = `${(node.range as [number, number]).join()}:${property}`
      if (seen.has(key)) return
      seen.add(key)
      context.report({ node, messageId: 'layoutAnimation', data: { property } })
    }
    /** Reports a property found in the text of a template, at the place of the text it was found at. */
    const reportAt = (quasi: Node, offset: number, property: string) => {
      const start = (quasi.range as [number, number])[0] + 1 + offset
      const loc = {
        start: context.sourceCode.getLocFromIndex(start),
        end: context.sourceCode.getLocFromIndex(start + property.length),
      }
      context.report({ loc, messageId: 'layoutAnimation', data: { property } })
    }

    /** Reports each property of a step or a block that is a layout property. */
    const checkStep = (step: NodeOf<'ObjectExpression'>) => {
      for (const property of step.properties) {
        const name = property.type === 'Property' ? propertyName(property) : null
        if (name !== null && isLayoutProperty(name)) report(property, name)
      }
    }

    /** The steps of the first argument of `keyframes`: the object by step, or the array of blocks, or a function that returns either. */
    const checkKeyframes = (argument: Node | undefined) => {
      let steps: Node | null = argument ? unwrap(argument) : null
      if (steps?.type === 'ArrowFunctionExpression' && steps.expression) steps = unwrap(steps.body)
      if (steps?.type === 'Identifier') steps = resolveObject(context, steps)
      for (const block of blocksOf(steps)) {
        const object = asObject(block)
        if (object) checkStep(object)
      }
    }

    /** Reports the layout properties a `transition` value names. */
    const checkTransition = (value: Node, at: Node) => {
      const text = textOf(value)
      if (text !== null) for (const word of layoutWords(text)) report(at, word)
    }

    /** Reads a style object, and the objects in it (nested selectors, at-rules), for a `transition`. */
    const checkStyle = (node: Node | null | undefined) => {
      const value = node ? unwrap(node) : null
      if (value?.type === 'ArrowFunctionExpression' && value.expression)
        return checkStyle(value.body)
      if (value?.type === 'ArrayExpression') {
        for (const element of value.elements) checkStyle(element)
      }
      if (value?.type !== 'ObjectExpression') return
      for (const property of value.properties) {
        if (property.type !== 'Property') continue
        const name = propertyName(property)
        if (name !== null && TRANSITION_KEYS.has(name)) checkTransition(property.value, property)
        else checkStyle(property.value)
      }
    }

    /** Reads the text of a template for what it declares. */
    const checkTemplate = (
      node: NodeOf<'TaggedTemplateExpression'>,
      pattern: RegExp,
      transition: boolean
    ) => {
      for (const quasi of node.quasi.quasis) {
        for (const match of quasi.value.raw.matchAll(pattern)) {
          const text = match[1] as string
          const offset = match.index + match[0].lastIndexOf(text)
          if (transition) for (const word of layoutWords(text)) reportAt(quasi, offset, word)
          else if (isLayoutProperty(text)) reportAt(quasi, match.index, text)
        }
      }
    }

    const check = (node: Rule.Node) => {
      const call = node as NodeOf<'CallExpression' | 'TaggedTemplateExpression'>
      const name = umberCallName(context, call)
      const isTemplate = call.type === 'TaggedTemplateExpression'
      if (name === 'keyframes') {
        if (isTemplate) checkTemplate(call, DECLARATION, false)
        else checkKeyframes(call.arguments[0])
      } else if (name === 'transition' && !isTemplate) {
        const property = resolveObject(context, call.arguments[0])?.properties.find(
          (each) => each.type === 'Property' && propertyName(each) === 'property'
        )
        if (property?.type === 'Property') checkTransition(property.value, property)
      } else if (name === 'css' || name === 'StyleSheet.create' || isStyledResult(context, call)) {
        if (isTemplate) checkTemplate(call, TRANSITION_DECLARATION, true)
        else for (const argument of call.arguments) checkStyle(argument)
      }
    }

    return { CallExpression: check, TaggedTemplateExpression: check }
  },
})
