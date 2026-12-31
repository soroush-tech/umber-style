# withUmber()

Wraps the config of Next.js so that `next build` with Turbopack writes the static base classes of the styled components of the App Router to CSS files. The set-up and what the build writes are in [CSS files from a Next.js build](../../../docs/turbopack.md).

## API

```text
import { withUmber } from '@umber-style/turbopack-next'

withUmber(nextConfig?: NextConfig | ConfigFunction, options?: UmberOptions): ConfigFunction
```

`nextConfig` is a config object or function, by default `{}`. `ConfigFunction` is `(phase, context) => config`, which Next.js calls.

| Option of `UmberOptions`                                                                                   | Default |
| ---------------------------------------------------------------------------------------------------------- | ------- |
| `packages`: installed packages that `compiled` or `configure` of the app come through, names or `@scope/*` | none    |

In every phase but the production build the function returns the config as given. In `next build` it compiles the app with Vite once, into the folder `.umber`, and adds a rule of [the loader](loader.docs.md) to `turbopack.rules` for `*.ts`, `*.tsx`, `*.js` and `*.jsx`, after the rules the config has. It finds the module that calls `configure` by its `plugins: [compiled()]`, from [the `/runtime` entry](runtime.docs.md). The components of the packages in `packages` are not compiled.

`vite` (8) is an optional peer: without it `next build` stops with an error that says to add it. The other errors are [these](../../../docs/turbopack.md#errors-of-the-build).

## Examples

A library that passes `compiled` on:

```ts
const nextConfig: NextConfig = { poweredByHeader: false }
const config = withUmber(nextConfig, { packages: ['@acme/*'] })
```

## Limits

- See [the limits of a Next.js build](../../../docs/turbopack.md#limits).
