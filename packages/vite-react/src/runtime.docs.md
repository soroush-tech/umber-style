# compiled() and leaveOut() for React

The half of the Vite plugin that runs in the app.

## API

```text
import { compiled, leaveOut } from '@umber-style/vite-react/runtime'

compiled(): CachePlugin
leaveOut(styles: CompiledStyles, files: readonly string[]): void
registerCompiled(classes, keyframes, variables): void
withPlan(component, stamp, leading, propsFrom?): component
```

`compiled` is the [plugin](../../core/src/CachePlugin.docs.md) of `configure({ plugins: [compiled()] })`. In a production build in a browser, the classes that the CSS files hold are neither worked out nor written again, and the rules that the run time writes go into an adopted style sheet, which stands after every CSS file, as does a copy of the rules of components that a server sent. In development, on a server with no call of `leaveOut` and in a browser with no adopted style sheets it changes nothing.

`leaveOut` is for the code of a server: it leaves the static styles of the CSS files `files` out of the HTML that this server renders from then on. `styles` (`CompiledStyles`) is the content of `.vite/umber.json` of the browser build. Call it once, when the server starts, with the names the files have in that build, with no slash in front. A name that `styles` does not have changes nothing, and neither does a call in a browser. It covers the default style only, not the cache of a `CacheProvider`. See [Send the static styles once](../../../docs/vite.md#send-the-static-styles-once).

`registerCompiled` and `withPlan` are internal to the build: the generated code calls them, an app does not.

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

## Limits

- Every page has to link all of the files given to `leaveOut`: a component has no static style on a page that does not, until the script has run, and never with scripts off.
- A library that calls `compiled()` itself, or wraps it in a function of its own, is not found by the build: it has to export `compiled` again.
