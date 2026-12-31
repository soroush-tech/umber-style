# umber() for Vue

The Vite plugin that writes the static base class of each exported styled component to CSS in `vite build`. The set-up is in [CSS files from a Vite build](../../../docs/vite.md#vue).

## API

```text
import { umber } from '@umber-style/vite-vue'

umber(options?: UmberOptions): Plugin
```

`UmberOptions` and what the plugin does are those of [`umber()` for React](../../vite-react/src/umber.docs.md), over `@umber-style/vue`. Export the components from a `.ts` file: one that `styled` makes inside `<script setup>` stays at run time.

## Examples

A library that passes `compiled` on:

```ts
// The plugins of vite.config.ts.
const plugins = [umber({ packages: ['@acme/*'] })]
```
