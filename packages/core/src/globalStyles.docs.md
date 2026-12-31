# globalStyles()

Styles that are not a class: selectors and at-rules. The bindings' use of them is in [Animations and global styles](../../../docs/animations-and-global-styles.md).

## API

```text
import { globalStyles } from '@umber-style/core'

globalStyles<T>(styles: GlobalStylesInput<T>): GlobalStyles<T>
globalStyles<T>`body { margin: 0; }`
```

It returns a frozen handle and writes nothing: `engine.insertGlobal(handle)` does. It can be called before there is an engine or a theme.

- `GlobalStyleObject`: selectors and at-rules to a `GlobalStyleValue`: a style, a sheet entry, the selectors of a conditional at-rule, the descriptors of an at-rule such as `@font-face` (`AtRuleDescriptors`), a list of them, or nothing.
- `GlobalStylesInput<T>`: that object, or a function of the theme that returns it.
- `GlobalStyles<T>`: `id` (`global-<hash>`), `resolve(readTheme)`, and `styles`, the CSS text, which is undefined for a function of the theme.
- `GlobalInput<T>`: what `insertGlobal` takes: a handle, an object, a function, nothing, or a list of them.

It throws a `TypeError` for styles that are not an object or a function, and, when they are compiled, for a key that holds no style.

## Examples

A handle with a token and a font, written and released:

```ts
const base = globalStyles<typeof theme>((refs) => ({
  body: { margin: 0, color: refs.palette.primary },
  '@font-face': { fontFamily: 'Brand', src: 'url(brand.woff2)' },
}))

const release = engine.insertGlobal(base)
release()
```
