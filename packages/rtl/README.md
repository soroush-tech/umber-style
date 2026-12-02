# @umber-style/rtl

The plugin of the default style that writes both directions of a style in one class: each declaration that has a side is written as it is under `:dir(ltr)` and for the other side under `:dir(rtl)`, and the browser picks by the `dir` attribute of the page.

Install: `pnpm add @umber-style/rtl`.

```ts
import { configure } from '@umber-style/react'
import { rtl } from '@umber-style/rtl'

configure({ plugins: [rtl()] })
```

`Direction`, which `@umber-style/react`, `@umber-style/vue` and `@umber-style/react-native` export, holds an area in one direction.

Documentation: [docs](../../docs/README.md), and [Right to left](../../docs/right-to-left.md) for this package.
