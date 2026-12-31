# Theme and Register

The theme type of every API, which an app fills with the shape of its themes. The ways to do it are in [Themes](../../../docs/themes.md).

## API

```text
import type { Theme, Register, DeepPartial, ThemeInput } from '@umber-style/core'
```

- `Theme`: has no members of its own. It takes those of the themes in `Register`, and an app adds more by merging.
- `Register`: an app merges `themes`, a record of its themes, into it.
- `DeepPartial<T>`: every key optional at every depth; functions stay whole. `DeepPartialObject<T>` is what it is for an object.
- `ThemeInput<T>`: what a theme provider takes: a `DeepPartial<T>`, or a function of the theme above that returns one.

## Examples

These are types only; [Themes](../../../docs/themes.md) shows them in use.
