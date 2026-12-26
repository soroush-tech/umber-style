import { createAdoptedSheet } from './adoptedSheet'

/** A constructed style sheet as far as the sheet uses one: `bad` is rejected, as a browser rejects a rule. */
class FakeSheet {
  cssRules: { cssText: string }[] = []
  insertRule(cssText: string, index: number): number {
    if (cssText === 'bad') throw new Error('not a rule')
    this.cssRules.splice(index, 0, { cssText })
    return index
  }
  deleteRule(index: number): void {
    this.cssRules.splice(index, 1)
  }
}

/** A page whose window makes `FakeSheet`s, with a sheet of the app adopted already. */
function createPage() {
  const own = new FakeSheet()
  const page = { adoptedStyleSheets: [own], defaultView: { CSSStyleSheet: FakeSheet } }
  return { page, own, asDocument: page as unknown as Document }
}

const readText = (sheet: FakeSheet): string[] => sheet.cssRules.map(({ cssText }) => cssText)

describe('createAdoptedSheet', () => {
  it('adds its style sheet to the page, after those there, when the first rule is written', () => {
    const { page, own, asDocument } = createPage()
    const sheet = createAdoptedSheet(asDocument, undefined)
    expect(sheet.document).toBe(asDocument)
    expect(page.adoptedStyleSheets).toEqual([own])
    sheet.insert('.a{}')
    sheet.insert('.b{}')
    expect(page.adoptedStyleSheets).toHaveLength(2)
    expect(page.adoptedStyleSheets[0]).toBe(own)
    expect(readText(page.adoptedStyleSheets[1])).toEqual(['.a{}', '.b{}'])
    expect(sheet.rules).toEqual(['.a{}', '.b{}'])
  })

  it('skips a rule the browser rejects, and tells onReject when there is one', () => {
    const onReject = vi.fn()
    for (const given of [onReject, undefined]) {
      const sheet = createAdoptedSheet(createPage().asDocument, given)
      sheet.insert('bad')
      sheet.insert('.a{}')
      expect(sheet.rules).toEqual(['.a{}'])
    }
    expect(onReject.mock.calls).toEqual([['bad', 'not a rule']])
  })

  it('removes a rule from where it is now, whatever others put in the style sheet', () => {
    const { page, asDocument } = createPage()
    const sheet = createAdoptedSheet(asDocument, undefined)
    for (const rule of ['.a{}', '.b{}', '.c{}']) sheet.insert(rule)
    const [, made] = page.adoptedStyleSheets
    made.insertRule('.other{}', 0)
    sheet.remove?.(1)
    expect(sheet.rules).toEqual(['.a{}', '.c{}'])
    expect(readText(made)).toEqual(['.other{}', '.a{}', '.c{}'])
  })
})
