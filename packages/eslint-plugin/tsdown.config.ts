import { defineConfig } from 'tsdown'

// One entry, plain JavaScript for both tools, with no dependency: the plugin is loaded by ESLint
// and by oxlint (which imports it by its package name). The oxlint preset is a JSON file, copied
// as it is into `dist`, next to the entry it loads.
export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  copy: ['oxlint.json'],
  // The JavaScript ships without the JSDoc, which the declarations keep (see packages/react/tsdown.config.ts).
  outputOptions: { comments: { jsdoc: false } },
})
