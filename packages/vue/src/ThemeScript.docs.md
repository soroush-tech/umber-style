# ThemeScript

The inline script of [`themeScript`](../../core/src/themeScript.docs.md) as an element, which puts the stored theme name on `<html>` before the first paint.

## API

```text
import { ThemeScript } from '@umber-style/vue'

h(ThemeScript, { names })
```

Its props are the [options of `themeScript`](../../core/src/themeScript.docs.md) with their defaults, `choices` included, and `nonce` (default none) for a policy that allows scripts by nonce. It throws what `themeScript` throws. Render it in the `<head>` of a server render.

## Examples

A page with two themes that follows the device:

```ts
const head = () => h(ThemeScript, { names: ['light', 'dark'], system: true, nonce: 'r4nd0m' })
```

## Limits

- A render in the browser does not run the script.
