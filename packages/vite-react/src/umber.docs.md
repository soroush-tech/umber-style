# umber() for React

The Vite plugin that writes the static base class of each exported styled component to CSS in `vite build`. The set-up, what the build writes and what stays at run time are in [CSS files from a Vite build](../../../docs/vite.md).

## API

```text
import { umber } from '@umber-style/vite-react'

umber(options?: UmberOptions): Plugin
```

| Option of `UmberOptions`                                                                                   | Default |
| ---------------------------------------------------------------------------------------------------------- | ------- |
| `packages`: installed packages that `compiled` or `configure` of the app come through, names or `@scope/*` | none    |

The plugin finds the module of the app that calls `configure` by its `plugins: [compiled()]`, from [the `/runtime` entry](runtime.docs.md). Development is not changed. The components of the packages in `packages` are not compiled. It needs Vite 8; `vite` is an optional peer that only this entry loads. The build stops with [these errors](../../../docs/vite.md#errors-of-the-build).

## Examples

A library that passes `compiled` on:

```ts
// The plugins of vite.config.ts.
const plugins = [umber({ packages: ['@acme/*'] })]
```

## Limits

- See [the limits of a Vite build](../../../docs/vite.md#limits).
