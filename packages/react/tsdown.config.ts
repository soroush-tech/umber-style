import { defineConfig } from 'tsdown'

// The client build and the server build are two entries; the `react-server` export condition picks
// the second one. `internal` is the entry of the sibling packages (`@umber-style/next`); `next` is the deprecated Next.js entry, the files that import `next`.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'index.server': 'src/index.server.ts',
    internal: 'src/internal.ts',
    next: 'src/next.tsx',
    testing: 'src/testing.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  unbundle: true,
  clean: true,
  // The JavaScript ships without the JSDoc, which the declarations keep: Next.js estimates the size
  // of a shared chunk from code before minification, and the comments alone put the code the root
  // layout and the client components share past the size at which it merges that chunk (#102).
  outputOptions: { comments: { jsdoc: false } },
})
