# Types of @umber-style/css

Types of `@umber-style/core`, exported again under the names apps import. The types of this package's own functions are on the page of each function.

## API

| Type                       | What it is                                                           |
| -------------------------- | -------------------------------------------------------------------- |
| `CSSObject`                | A style object                                                       |
| `WebStyleObject`           | A style object of the web                                            |
| `StyleObject`              | A style object as the engine holds it                                |
| `GlobalStyleObject`        | Global styles: selectors and at-rules as keys                        |
| `Interpolation`            | What a style can be made of                                          |
| `SerializedStyles`         | A style after it is serialized                                       |
| `Keyframes`                | What `keyframes` of the core returns                                 |
| `KeyframesSteps`           | The steps of an animation                                            |
| `Theme`                    | The theme of the app                                                 |
| `Register`                 | The interface an app declares its theme on                           |
| `StyleTypeOptions`         | The strict switch: see [Typed styles](../../../docs/typed-styles.md) |
| `Cache`, `CacheOptions`    | A cache and its options                                              |
| `UmberCache`, `UmberSheet` | A cache of `@umber-style/cache` and its style elements               |
| `Sheet`                    | Where a cache writes its rules                                       |

`@umber-style/css/create-instance` exports again `Cache`, `CacheOptions`, `GlobalStyleObject`, `KeyframesSteps`, `Sheet`, `StyleObject`, `UmberCache`, `UmberSheet` and `WebStyleObject`.

## Examples

A style typed where it is written:

```ts
import { css, type CSSObject } from '@umber-style/css'

const card: CSSObject = { padding: 8 }
const name = css(card)
```
