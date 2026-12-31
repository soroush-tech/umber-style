# Style types of the web

The types of a style on the web. What they accept, and the strict switch, is in [Typed styles](../../../docs/typed-styles.md).

## API

```text
import type { WebStyleObject, CSSObject, Interpolation } from '@umber-style/core'
```

| Type                      | What it is                                                                     |
| ------------------------- | ------------------------------------------------------------------------------ |
| `WebStyleObject`          | A style: CSS properties, custom properties, selectors, at-rules and `label`    |
| `CSSObject`               | `WebStyleObject` under the name apps annotate with                             |
| `WebProperties`           | The CSS properties alone                                                       |
| `WebNested`               | What a selector or an at-rule holds: a `WebStyleObject` or nothing             |
| `StyleTypeOptions`        | Merge `isStrict: true` into it for the strict types                            |
| `SerializedStyles`        | What `css()` of a web binding returns: a sheet entry with `name` and `styles`  |
| `InterpolationResult`     | What a style function may return                                               |
| `Interpolation<Props, T>` | A style in any form `styled` takes                                             |
| `CssArgument`             | What `css()` of a binding takes: the same without functions                    |
| `StaticTemplateValue`     | What a `css`, `keyframes` or `globalStyles` template takes between its strings |
| `TemplateValue<Props, T>` | What a `styled` template takes: also functions of the props and the theme      |
| `ComponentSelector`       | A styled component used as a selector                                          |

## Examples

These are types only; [Typed styles](../../../docs/typed-styles.md) shows them in use.
