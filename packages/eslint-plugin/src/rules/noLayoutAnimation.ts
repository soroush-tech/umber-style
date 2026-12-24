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

/** A time in a `transition` value: `200ms`, `0s`, `.5s`. */
const TIME = /^(?:\d+(?:\.\d*)?|\.\d+)m?s$/

/** The entries of a `transition` value: its parts between the commas that are not inside parentheses. */
function entriesOf(text: string): string[] {
  const entries: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === '(') depth++
    else if (char === ')') depth--
    else if (char === ',' && depth === 0) {
      entries.push(text.slice(start, index))
      start = index + 1
    }
  }
  entries.push(text.slice(start))
  return entries
}

/** The layout properties a `transition` value names: every word that `isLayout` says is one (`width 200ms, opacity 1s`), except in an entry whose first time is zero (`width 0s`). */
function layoutWords(text: string, isLayout: (word: string) => boolean): string[] {
  return entriesOf(text).flatMap((entry) => {
    const words = entry.split(/[\s()]+/).filter((word) => word !== '')
    const duration = words.find((word) => TIME.test(word))
    if (duration !== undefined && Number.parseFloat(duration) === 0) return []
    return entry.split(/[\s,()]+/).filter((word) => word !== '' && isLayout(word))
  })
}

/** Whether a value is a duration of zero: `0`, `'0s'`, `'0ms'`, or a list of them. */
function isZeroDuration(value: Node): boolean {
  const unwrapped = unwrap(value)
  if (unwrapped.type === 'Literal' && unwrapped.value === 0) return true
  const text = textOf(unwrapped)
  if (text === null) return false
  const entries = entriesOf(text).map((entry) => entry.trim())
  return entries.every((entry) => TIME.test(entry) && Number.parseFloat(entry) === 0)
}

/** The file is one of React Native's: its name has a `.native.` part (`Sidebar.native.tsx`). */
const NATIVE_FILE = /\.native\.[^/\\]*$/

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

/** The keys of a style that hold the duration of a transition. */
const DURATION_KEYS = new Set(['transitionDuration', 'transition-duration'])

/** The keys of a style that hold a transition. */
const TRANSITION_KEYS = new Set(['transition', 'transitionProperty', 'transition-property'])

/** Whether a style object gives its transition a duration of zero, so that the transition moves nothing. */
function isInstantStyle(style: NodeOf<'ObjectExpression'>): boolean {
  return style.properties.some((property) => {
    if (property.type !== 'Property') return false
    const key = propertyName(property)
    return key !== null && DURATION_KEYS.has(key) && isZeroDuration(property.value)
  })
}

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
    schema: [
      {
        type: 'object',
        properties: { allow: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      layoutAnimation:
        'Animating {{property}} makes the browser lay out and paint every frame; animate transform (translate, scale) instead. For a size that pushes content, transition the grid tracks of the parent (grid-template-columns, grid-template-rows).',
      layoutAnimationNative:
        'Animating {{property}} makes React Native lay out on every frame; animate transform (translate, scale) instead.',
    },
  },
  create(context) {
    const options = context.options[0] as { allow?: string[] } | undefined
    const allowed = new Set((options?.allow ?? []).map(kebab))
    const messageId = NATIVE_FILE.test(context.filename)
      ? 'layoutAnimationNative'
      : 'layoutAnimation'
    /** Whether a property is a layout property that the options do not allow. */
    const isLayout = (name: string) => isLayoutProperty(name) && !allowed.has(kebab(name))
    const seen = new Set<string>()
    const report = (node: Node, property: string) => {
      const key = `${(node.range as [number, number]).join()}:${property}`
      if (seen.has(key)) return
      seen.add(key)
      context.report({ node, messageId, data: { property } })
    }
    /** Reports a property found in the text of a template, at the place of the text it was found at. */
    const reportAt = (quasi: Node, offset: number, property: string) => {
      const start = (quasi.range as [number, number])[0] + 1 + offset
      const loc = {
        start: context.sourceCode.getLocFromIndex(start),
        end: context.sourceCode.getLocFromIndex(start + property.length),
      }
      context.report({ loc, messageId, data: { property } })
    }

    /** Reports each property of a step or a block that is a layout property. */
    const checkStep = (step: NodeOf<'ObjectExpression'>) => {
      for (const property of step.properties) {
        const name = property.type === 'Property' ? propertyName(property) : null
        if (name !== null && isLayout(name)) report(property, name)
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
      if (text !== null) for (const word of layoutWords(text, isLayout)) report(at, word)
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
      const isInstant = isInstantStyle(value)
      for (const property of value.properties) {
        if (property.type !== 'Property') continue
        const name = propertyName(property)
        const isTransition = name !== null && TRANSITION_KEYS.has(name)
        if (!isTransition) checkStyle(property.value)
        else if (!isInstant) checkTransition(property.value, property)
      }
    }

    /** Reads the options of a `transition()` call: its `property`, unless its `duration` is zero. */
    const checkTransitionCall = (call: NodeOf<'CallExpression'>) => {
      const options = resolveObject(context, call.arguments[0])
      const find = (key: string) =>
        options?.properties.find((each) => each.type === 'Property' && propertyName(each) === key)
      const property = find('property')
      const duration = find('duration')
      const isInstant = duration?.type === 'Property' && isZeroDuration(duration.value)
      if (property?.type === 'Property' && !isInstant) checkTransition(property.value, property)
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
          if (transition)
            for (const word of layoutWords(text, isLayout)) reportAt(quasi, offset, word)
          else if (isLayout(text)) reportAt(quasi, match.index, text)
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
        checkTransitionCall(call)
      } else if (name === 'css' || name === 'StyleSheet.create' || isStyledResult(context, call)) {
        if (isTemplate) checkTemplate(call, TRANSITION_DECLARATION, true)
        else for (const argument of call.arguments) checkStyle(argument)
      }
    }

    return { CallExpression: check, TaggedTemplateExpression: check }
  },
})
