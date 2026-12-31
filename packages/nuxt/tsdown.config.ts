import { defineConfig } from 'tsdown'

// Two builds. `index` is the module, which Nuxt runs while it builds the app: ES module and CommonJS, as every
// package. The files of `runtime` are not entries of the package: the module gives Nuxt their paths, and the
// build of the app bundles them. They are one ES module each, as they read `import.meta`, with `.js` and
// `.d.ts` names, which Nuxt and TypeScript find from a path with no extension.
export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    format: ['esm', 'cjs'],
    dts: { cjsDefault: false },
    clean: true,
    // `import.meta.url` in the CommonJS build.
    shims: true,
    outputOptions: { exports: 'named' },
  },
  {
    entry: {
      choices: 'src/runtime/choices.ts',
      composables: 'src/runtime/composables.ts',
      'leftOut.server': 'src/runtime/leftOut.server.ts',
      nonce: 'src/runtime/nonce.ts',
      'page.server': 'src/runtime/page.server.ts',
      setup: 'src/runtime/setup.ts',
      'theme.server': 'src/runtime/theme.server.ts',
    },
    outDir: 'dist/runtime',
    format: ['esm'],
    dts: true,
    fixedExtension: false,
    // Modules of the app that is built: Nuxt makes them.
    deps: { neverBundle: [/^#/, /^virtual:/] },
  },
])
