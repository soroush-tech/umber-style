import { defineConfig } from 'tsdown'

// `index` is a `'use client'` module, the files of the registry bundled into it. `@umber-style/react` and
// `@umber-style/core` are dependencies, never bundled: the context of the registry has to be the one the
// binding's components read. `cookie` and `cookie.server` are the two builds of `./cookie`, which the
// `react-server` export condition picks between.
export default defineConfig({
  entry: {
    index: 'src/index.tsx',
    cookie: 'src/cookie.ts',
    'cookie.server': 'src/cookie.server.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // The JavaScript ships without the JSDoc, which the declarations keep (see packages/react/tsdown.config.ts).
  outputOptions: { comments: { jsdoc: false } },
})
