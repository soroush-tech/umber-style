import { createDefaultStyle } from './defaultStyle'
import { resetForTests } from '../testing'

/** What a server render writes into the document: the stamp of its options, on a `<meta>`. */
function writeStamp(content: string): HTMLMetaElement {
  const meta = document.createElement('meta')
  meta.name = 'css-options'
  meta.content = content
  document.head.append(meta)
  return meta
}

afterEach(() => {
  document.head.innerHTML = ''
})

describe('an unconfigured engine under jsdom, after resetForTests', () => {
  it('is the default engine', () => {
    resetForTests()
    expect(() => createDefaultStyle().getEngine()).not.toThrow()
  })

  it('throws while a server render has left its stamp in the document, and not once it is removed', () => {
    const stamp = writeStamp('a-stamp-of-other-options')
    resetForTests()
    expect(() => createDefaultStyle().getEngine()).toThrow(
      /the server rendered this page with other options/
    )
    stamp.remove()
    resetForTests()
    expect(() => createDefaultStyle().getEngine()).not.toThrow()
  })
})
