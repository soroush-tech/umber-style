# findMissingStyles()

Looks at a page and lists classes with no rule and variables with no value. The check that runs by itself in development is in [the development checker](../../../docs/testing.md#the-development-checker).

## API

```text
import { findMissingStyles, isDevelopment } from '@umber-style/core'

findMissingStyles(root?: Document | Element, options?: FindMissingStylesOptions): StyleProblem[]
isDevelopment(): boolean
```

| Option                              | Default                                    |
| ----------------------------------- | ------------------------------------------ |
| `prefix`: the prefix of the engine  | the one the style elements of the page say |
| `elements`: the elements to look at | `root` and everything under it             |

`root` is the document by default. Without a document or a style element of an engine the list is empty. A `StyleProblem` is `kind`, `name`, `element`, `message` and `key`. `StyleProblemKind` is `class-without-rule`, `variable-without-value` or `root-without-theme`.

`isDevelopment` is whether `process.env.NODE_ENV` is `'development'`.

## Examples

A class that no rule names:

```ts
const problems = findMissingStyles(document, { prefix: 'app' })
const kinds = problems.map(({ kind, name, element }) => [kind, name, element])
// [['class-without-rule', 'app-nothing', 'p[title]']]
```

## Limits

- Rules for `:hover`, `:focus` and the like are not checked.
