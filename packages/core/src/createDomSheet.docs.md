# createDomSheet() and createMemorySheet()

Where a cache writes its rules: style elements of a document, or memory. A sheet of your own is any object with `insert(rule)` and `rules`.

## API

```text
import { createDomSheet, createMemorySheet } from '@umber-style/core'

createDomSheet(key: string, container?: Node, options?: DomSheetOptions): Sheet
createMemorySheet(): Sheet
```

`createDomSheet` writes to the `<style data-style="key">` elements under `container` (default `document.head`), and takes over or makes them at its first rule. Its default needs a `document`.

| Option of `DomSheetOptions`                                                                     | Default                                                            |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `speedy`: rules go into one element with `insertRule`; else each rule is the text of an element | `true` in production and where there is no `process`, else `false` |
| `onReject(rule, message)`: called for a rule that `insertRule` refused, which is skipped        | none                                                               |
| `nonce`: the `nonce` attribute of an element the sheet makes                                    | none                                                               |

`Sheet` has `insert(rule)` and `rules`. `replace(index, rule)`, `remove(index)` and `document` are optional: without `remove` nothing is ever taken out, and a cache reads the server's styles in `document`.

## Examples

A cache for an iframe writes, and reads, in that document:

```ts
const sheet = createDomSheet('frame', iframe.contentDocument.head)
const cache = createCache({ prefix: 'frame', sheet })
cache.css({ color: 'red' })
```
