# compiled() for Next.js

The half of `withUmber` that runs in the app.

## API

```text
import { compiled } from '@umber-style/turbopack-next/runtime'

compiled(): CachePlugin
registerLinked(classes, keyframes, variables): void
withPlan(component, stamp, leading, propsFrom?): component
```

`compiled` is the [plugin](../../core/src/CachePlugin.docs.md) of `configure({ plugins: [compiled()] })`. It is that of [a Vite build](../../vite-react/src/runtime.docs.md), and on a server a compiled component also sends no rule of its base, with no call by the app: Next.js links the CSS file on the routes that have the module.

`registerLinked` and `withPlan` are internal to the build: the generated code calls them, an app does not.

## Examples

The plugin that goes to `configure`:

```ts
// In the module that calls configure: plugins: [compiled()]
const plugin = compiled()
```
