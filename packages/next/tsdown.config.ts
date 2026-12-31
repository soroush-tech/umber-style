import { defineConfig } from 'tsdown'

// `index` is a `'use client'` module, the files of the registry bundled into it. `@umber-style/react` and
// `@umber-style/core` are dependencies, never bundled: the context of the registry has to be the one the
// binding's components read. `cookie` and `cookie.server` are the two builds of `./cookie`, which the
// `react-server` export condition picks between. `index.server` is the `.` entry of server components: it
// imports `index`, which stays a client reference, and shares `requestRecord.server` with `cookie.server`, so
// both are entries, and neither is bundled into what imports it. The import of `index` is left external and
// given the file of the format: bundled, it would reach the registry past its `'use client'` module.
export default defineConfig({
  entry: {
    index: 'src/index.tsx',
    'index.server': 'src/index.server.tsx',
    'requestRecord.server': 'src/requestRecord.server.ts',
    cookie: 'src/cookie.ts',
    'cookie.server': 'src/cookie.server.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // The JavaScript ships without the JSDoc, which the declarations keep (see packages/react/tsdown.config.ts).
  plugins: [
    {
      name: 'client-entry-of-server-build',
      resolveId: (source, importer) =>
        source === './index' && importer && /index\.server\.tsx$/.test(importer)
          ? { id: './index', external: true }
          : null,
    },
  ],
  outputOptions: (options, format) => ({
    ...options,
    comments: { jsdoc: false },
    // A chunk the two `cookie` builds share keeps its export names (see packages/react/tsdown.config.ts).
    minifyInternalExports: false,
    paths: { './index': `./index.${format === 'cjs' ? 'cjs' : 'mjs'}` },
  }),
})
