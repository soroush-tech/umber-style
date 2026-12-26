import type { PluginSheetOptions, Sheet } from '@umber-style/core'
import type { SentRule } from '@umber-style/core/internal'

/** The sheet of `createAdoptedSheet`, which also holds a copy of the rules that a server sent. */
export interface AdoptedSheet extends Sheet {
  /** Copies `rules` after those copied before, without the rules that are compiled. */
  copy(rules: readonly SentRule[]): void
  /** Takes the rules that are compiled by now out of the copy. */
  dropCompiled(): void
}

/** Deletes `rule`, found by where it is now, from `sheet`. */
function deleteRule(sheet: CSSStyleSheet, rule: CSSRule): void {
  sheet.deleteRule(Array.prototype.indexOf.call(sheet.cssRules, rule))
}

/**
 * A sheet over a constructed style sheet of the window of `page`, made and added to
 * `page.adoptedStyleSheets` when its first rule is written or copied, with another in front of it for the
 * copy of what a server sent. A rule the browser rejects is told to `onReject` and skipped. `compiled`
 * grows: the classes that the CSS files hold.
 */
export function createAdoptedSheet(
  page: Document,
  onReject: PluginSheetOptions['onReject'],
  compiled: ReadonlySet<string>
): AdoptedSheet {
  let opened: { sent: CSSStyleSheet; own: CSSStyleSheet } | undefined
  const rules: string[] = []
  // The browser's object of each rule of `rules`: a rule is removed from where its object is at the time.
  const objects: CSSRule[] = []
  let copies: { rule: SentRule; object: CSSRule }[] = []

  const open = () => {
    const { CSSStyleSheet: Constructed } = page.defaultView as Window & typeof globalThis
    const made = { sent: new Constructed(), own: new Constructed() }
    // Assigned, not pushed: the first browsers with constructed sheets gave a list that cannot change.
    page.adoptedStyleSheets = [...page.adoptedStyleSheets, made.sent, made.own]
    return made
  }

  /** Adds `rule` at the end of `sheet`, and returns its object: none when the browser rejects it. */
  const append = (
    sheet: CSSStyleSheet,
    rule: string,
    onError?: PluginSheetOptions['onReject']
  ): CSSRule | undefined => {
    try {
      return sheet.cssRules[sheet.insertRule(rule, sheet.cssRules.length)]
    } catch (error) {
      onError?.(rule, (error as Error).message)
      return undefined
    }
  }

  // A rule that names another class too is that of its component only when both are compiled: in doubt it
  // stays in the copy, where it changes nothing.
  const isCompiled = ({ classes }: SentRule): boolean => classes.every((name) => compiled.has(name))

  return {
    rules,
    document: page,
    insert(rule) {
      opened ??= open()
      const object = append(opened.own, rule, onReject)
      if (object === undefined) return
      objects.push(object)
      rules.push(rule)
    },
    remove(index) {
      rules.splice(index, 1)
      const [object] = objects.splice(index, 1)
      deleteRule(object.parentStyleSheet as CSSStyleSheet, object)
    },
    copy(sent) {
      for (const rule of sent) {
        if (isCompiled(rule)) continue
        opened ??= open()
        // One the browser rejects is missing in the element of the server too.
        const object = append(opened.sent, rule.text)
        if (object) copies.push({ rule, object })
      }
    },
    dropCompiled() {
      copies = copies.filter(({ rule, object }) => {
        if (!isCompiled(rule)) return true
        deleteRule(object.parentStyleSheet as CSSStyleSheet, object)
        return false
      })
    },
  }
}
