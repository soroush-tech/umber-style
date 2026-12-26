import { createAdoptedSheet } from './adoptedSheet'

/** A constructed style sheet as far as the sheet uses one: `bad` is rejected, as a browser rejects a rule. */
class FakeSheet {
  cssRules: { cssText: string; parentStyleSheet: FakeSheet }[] = []
  insertRule(cssText: string, index: number): number {
    if (cssText === 'bad') throw new Error('not a rule')
    this.cssRules.splice(index, 0, { cssText, parentStyleSheet: this })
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
    const sheet = createAdoptedSheet(asDocument, undefined, new Set())
    expect(sheet.document).toBe(asDocument)
    expect(page.adoptedStyleSheets).toEqual([own])
    sheet.insert('.a{}')
    sheet.insert('.b{}')
    expect(page.adoptedStyleSheets).toHaveLength(3)
    expect(page.adoptedStyleSheets[0]).toBe(own)
    expect(readText(page.adoptedStyleSheets[2])).toEqual(['.a{}', '.b{}'])
    expect(sheet.rules).toEqual(['.a{}', '.b{}'])
  })

  it('skips a rule the browser rejects, and tells onReject when there is one', () => {
    const onReject = vi.fn()
    for (const given of [onReject, undefined]) {
      const sheet = createAdoptedSheet(createPage().asDocument, given, new Set())
      sheet.insert('bad')
      sheet.insert('.a{}')
      expect(sheet.rules).toEqual(['.a{}'])
    }
    expect(onReject.mock.calls).toEqual([['bad', 'not a rule']])
  })

  it('removes a rule from where it is now, whatever others put in the style sheet', () => {
    const { page, asDocument } = createPage()
    const sheet = createAdoptedSheet(asDocument, undefined, new Set())
    for (const rule of ['.a{}', '.b{}', '.c{}']) sheet.insert(rule)
    const [, , made] = page.adoptedStyleSheets
    made.insertRule('.other{}', 0)
    sheet.remove?.(1)
    expect(sheet.rules).toEqual(['.a{}', '.c{}'])
    expect(readText(made)).toEqual(['.other{}', '.a{}', '.c{}'])
  })

  describe('the copy of the rules of a server', () => {
    /** The rule of the first of `classes`, which its text also names the others of. */
    const createRule = (...classes: string[]) => ({
      text: `.${classes.join(' .')}{}`,
      classes,
    })

    it('is in front of the rules of the sheet, whichever comes first', () => {
      const { page, own, asDocument } = createPage()
      const sheet = createAdoptedSheet(asDocument, undefined, new Set())
      sheet.insert('.props{}')
      sheet.copy([createRule('a'), createRule('b')])
      sheet.copy([createRule('late')])
      expect(page.adoptedStyleSheets.map(readText)).toEqual([
        readText(own),
        ['.a{}', '.b{}', '.late{}'],
        ['.props{}'],
      ])
      expect(sheet.rules).toEqual(['.props{}'])
    })

    it('leaves out a compiled rule, and one the browser rejects, and adds no sheet for nothing', () => {
      const { page, own, asDocument } = createPage()
      const onReject = vi.fn()
      const sheet = createAdoptedSheet(asDocument, onReject, new Set(['a']))
      sheet.copy([createRule('a')])
      expect(page.adoptedStyleSheets).toEqual([own])
      sheet.copy([{ text: 'bad', classes: ['b'] }, createRule('b')])
      expect(readText(page.adoptedStyleSheets[1])).toEqual(['.b{}'])
      expect(onReject).not.toHaveBeenCalled()
    })

    it('lets go of a rule once every class it names is compiled', () => {
      const { page, asDocument } = createPage()
      const compiled = new Set<string>()
      const sheet = createAdoptedSheet(asDocument, undefined, compiled)
      sheet.copy([createRule('a'), createRule('a', 'b'), createRule('props')])
      compiled.add('a')
      sheet.dropCompiled()
      expect(readText(page.adoptedStyleSheets[1])).toEqual(['.a .b{}', '.props{}'])
      compiled.add('b')
      sheet.dropCompiled()
      expect(readText(page.adoptedStyleSheets[1])).toEqual(['.props{}'])
    })
  })
})
