import { defineConfig } from 'tsdown'

// One entry, a `'use client'` module. `@umber-style/react` and `@umber-style/core` are dependencies, never
// bundled: the registry has to be the one the binding's components write into.
export default defineConfig({
  entry: { index: 'src/index.tsx' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // The JavaScript ships without the JSDoc, which the declarations keep (see packages/react/tsdown.config.ts).
  outputOptions: { comments: { jsdoc: false } },
})
