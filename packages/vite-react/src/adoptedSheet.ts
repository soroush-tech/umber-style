import type { PluginSheetOptions, Sheet } from '@umber-style/core'

/**
 * A sheet over a constructed style sheet of the window of `page`, made and added to
 * `page.adoptedStyleSheets` when its first rule is written. A rule the browser rejects is told to
 * `onReject` and skipped.
 */
export function createAdoptedSheet(
  page: Document,
  onReject: PluginSheetOptions['onReject']
): Sheet {
  let sheet: CSSStyleSheet | undefined
  const rules: string[] = []
  // The browser's object of each rule of `rules`: a rule is removed from where its object is at the time.
  const objects: CSSRule[] = []

  const open = (): CSSStyleSheet => {
    const { CSSStyleSheet: Constructed } = page.defaultView as Window & typeof globalThis
    const made = new Constructed()
    // Assigned, not pushed: the first browsers with constructed sheets gave a list that cannot change.
    page.adoptedStyleSheets = [...page.adoptedStyleSheets, made]
    return made
  }

  return {
    rules,
    document: page,
    insert(rule) {
      sheet ??= open()
      try {
        const index = sheet.insertRule(rule, sheet.cssRules.length)
        objects.push(sheet.cssRules[index])
        rules.push(rule)
      } catch (error) {
        onReject?.(rule, (error as Error).message)
      }
    },
    remove(index) {
      rules.splice(index, 1)
      const [object] = objects.splice(index, 1)
      const { cssRules } = sheet as CSSStyleSheet
      sheet?.deleteRule(Array.prototype.indexOf.call(cssRules, object))
    },
  }
}
