# Types for binding authors

Types that the declarations of a binding name. An app has no use for them.

## API

```text
import type { BindingOptions, PropsTaking, ThemeText, WrapperOwnStatics } from '@umber-style/core'
```

- `BindingOptions<T>`: the options of a binding's `createStyle`: the [engine options](createEngine.docs.md), and `engine` to share one (the other options are then not used).
- `PropsTaking<P>`: the props of a component that a wrapper such as `withTheme` takes: those that accept `P`.
- `WrapperOwnStatics`: the names of the statics that a wrapper does not copy from the component it wraps.
- `ThemeText`: what `readThemeText` of an [engine](createEngine.docs.md) returns: `declarations` (`--name:value;` for each variable), `properties` (the `@property` rules) and `names`.

## Examples

These are types only; a binding imports them.
