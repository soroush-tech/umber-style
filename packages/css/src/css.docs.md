# css()

A style becomes a class name, a string. There is no theme. When to use it is in [Class names without a theme](../../../docs/css.md).

## API

```text
css(...inputs: CssInput[]): string
css(template: TemplateStringsArray, ...values: unknown[]): string
```

A style is written as in the rest of UmberStyle (see [Writing styles](../../../docs/writing-styles.md)): camelCase properties, numbers in pixels where CSS needs a unit, nested selectors with `&`, at-rules as keys. Equal styles give the same class, and its rules are written once. There are no options: the instance holds them ([createInstance](createInstance.docs.md)).

What it takes:

| Argument                                   | What happens                                              |
| ------------------------------------------ | --------------------------------------------------------- |
| A style object                             | Merged with the others, left to right, so the last wins   |
| A class name this cache made               | Resolved back to its style, and merged at its place       |
| Any other string with `:` or `{`           | CSS text, read as a template is, and merged at its place  |
| Any other string                           | Passed through as a class name, in front of the new class |
| A list, nested lists                       | Flattened                                                 |
| `false`, `null`, `undefined`, `''`, `true` | Nothing                                                   |
| A tagged template                          | Read as CSS text (below), the one style of the call       |

With nothing to write (no argument, only falsy values, an empty object) `css` returns the class names it was given, or `''`.

It throws a `TypeError` for CSS text that cannot be read, and for a function, as an argument or in a template.

### The tagged template

`css` is also a tag. The template is CSS text: declarations, nested rules, at-rules and comments.

Types: `CssFunction`, `CssInput`.

## Examples

One style object:

```ts
const card = css({ padding: 8, '&:hover': { opacity: 0.9 } })
// card is 'css-18abfvh'
// sheet.rules is ['.css-18abfvh{padding:8px;}', '.css-18abfvh:hover{opacity:0.9;}']
```

Lists, class names and merging:

```ts
const name = css({ color: 'red' })
css('app-card', { color: 'red' }, 'is-open') // `app-card is-open ${name}`
css('app-card') // 'app-card'

const base = css({ color: 'red', margin: 0 })
css(base, { color: 'blue' }) // the class of { margin: 0, color: 'blue' }
```

A class name holds neither `:` nor `{`, so a string that holds one of them, and is not a class this cache made, is CSS text: it is read as a tagged template with no interpolation is (below), and merged in order with the other arguments:

```ts
css('color: red; &:hover { opacity: 0.5; }') // the class of { color: 'red', '&:hover': { opacity: '0.5' } }

const base = css({ margin: 0, color: 'black' })
css(base, 'color: red; padding: 4px;', { padding: 8 }, 'app-card')
// `app-card ${the class of { margin: 0, color: 'red', padding: 8 }}`
```

Text that cannot be read throws the `TypeError` of the parser, with the line and the text around the place:

```text
parseStyleTemplate(): a "}" without a "{" at line 1: "color: red; }"
```

As a tag:

```ts
const color = 'red'
const tagged = css`
  color: ${color};
  &:hover {
    opacity: 0.5;
  }
`
// the class of { color: 'red', '&:hover': { opacity: '0.5' } }
```

An interpolation in a value, a selector or a property name is text. One alone between declarations is merged in: a style object, a class name this cache made, CSS text, or a list of them.

```ts
const base = css({ margin: 0 })
const extra = { padding: 4 }
const merged = css`
  ${base};
  ${extra};
  color: blue;
`
// the class of { margin: 0, padding: 4, color: 'blue' }
```

A function in a template is called with props in `styled`. `css` has no props and no theme, so a function in its template, or given to it as an argument (alone or in a list), throws a `TypeError` at once, rather than being called with nothing. It is the error of the `css()` of every binding (`packages/css/src/createInstance.test.ts`):

```text
css(): a function is not a style here, as an argument or as an interpolation: css() makes a class with no component, so it has no props or theme to call it with. For a value of the props, use a styled component's style function; for a value of the theme, give an entry of StyleSheet.create((theme) => ...) to the style prop.
```

Up to 0.8.0 a function given as an argument was dropped with no error, and a function in a template threw a message of this package's own.

## Limits

- Whether a string given to `css` is CSS text or class names is decided by `:` and `{` alone. Text without either (a lone `color red`) is taken as class names, and a class name that holds `:` but was not made by this cache is taken as text. A string of CSS text is parsed again on each call; a tagged template is parsed once for its call site.
- A function in a template throws; it is not called.
