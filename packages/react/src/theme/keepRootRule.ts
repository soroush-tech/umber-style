/**
 * Leaves one root rule of `prefix` in the style elements that React keeps for it (`data-precedence`): the
 * one in the element of `rootId`, written again there when an earlier pass deleted it, and none in any
 * other element. React keeps a style element for the life of the document, so after the root theme
 * changed (a refresh that renders another theme, a navigation back) the elements of the earlier ones are
 * still there. The elements a `StyleRegistry` wrote for `prefix` (`data-umber-registry`) count with them:
 * they stand for React's under a registry. Nothing changes until the element of `rootId` is in the
 * document. The elements of the browser's cache and of a registry an app wrote are not touched.
 */
export function keepRootRule(prefix: string, rootId: string, rule: string, page: Document): void {
  const elements = [
    ...page.querySelectorAll<HTMLStyleElement>(
      `style[data-precedence="${prefix}"], style[data-umber-registry][data-umber~="${prefix}"]`
    ),
  ]
  const own = elements.find((element) =>
    (element.dataset.href ?? element.dataset.umber)?.split(' ').includes(rootId)
  )
  if (own === undefined) return
  // The rule of a root theme, or of a theme set: its first block is on `:where(:root)`, on the root or a host with the attribute, or the media rule of the system's choice.
  const pattern = new RegExp(
    String.raw`^(@layer ${prefix}-theme\s*\{\s*)?(:where\(:root\)|:root\[data-|:host\(\[data-|@media [^{]*\(prefers-color-scheme: dark\)\s*\{\s*(:where\(:root:not\(\[data-|:root\[data-))`
  )
  for (const element of elements) {
    const { sheet } = element
    // An element that a content security policy refused has no sheet: it holds no rule to keep or remove.
    if (sheet === null) continue
    let isKept = element !== own
    for (let index = sheet.cssRules.length - 1; index >= 0; index--) {
      if (!pattern.test(sheet.cssRules[index].cssText)) continue
      if (isKept) sheet.deleteRule(index)
      isKept = true
    }
    if (!isKept) sheet.insertRule(rule, sheet.cssRules.length)
  }
}
