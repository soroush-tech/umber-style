# compiled() and leaveOut() for Vue

The half of the Vite plugin that runs in the app.

## API

```text
import { compiled, leaveOut } from '@umber-style/vite-vue/runtime'

compiled(): CachePlugin
leaveOut(styles: CompiledStyles, files: readonly string[]): void
registerCompiled(classes, keyframes, variables): void
withPlan(component, stamp, leading, propsFrom?): component
```

These are the functions and the `CompiledStyles` type of [the `/runtime` entry for React](../../vite-react/src/runtime.docs.md), with the same behaviour and limits. Import them from the package the app installs. `registerCompiled` and `withPlan` are internal to the build: an app does not call them.

## Examples

The plugin of `configure`, and a server that leaves a file out:

```ts
configure({ plugins: [compiled()] })

// On a server, once, at its start: the content of .vite/umber.json, and the files that every page links.
const styles: CompiledStyles = {
  'assets/index.css': { classes: [], keyframes: [], variables: [] },
}
leaveOut(styles, ['assets/index.css'])
```
