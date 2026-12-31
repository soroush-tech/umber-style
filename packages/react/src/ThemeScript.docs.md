# ThemeScript

The inline script of [`themeScript`](../../core/src/themeScript.docs.md) as an element, which puts the stored theme name on `<html>` before the first paint.

## API

```text
import { ThemeScript } from '@umber-style/react'

<ThemeScript names={names} />
```

`ThemeScriptProps` is the [options of `themeScript`](../../core/src/themeScript.docs.md) with their defaults, `choices` included, and `nonce` (default none) for a policy that allows scripts by nonce. It throws what `themeScript` throws. Render it in the `<head>` of a server render; it has no hook, so a server component can render it.

## Examples

A page with two themes that follows the device:

```tsx
const head = <ThemeScript names={['light', 'dark']} system nonce="r4nd0m" />
```

## Limits

- A render in the browser does not run the script.
