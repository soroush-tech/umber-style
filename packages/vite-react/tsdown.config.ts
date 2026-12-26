import { defineConfig } from 'tsdown'

// Two entries that share `basePlan.ts` alone: `index` runs in Node, in the build; `runtime` is in the bundle of the app.
export default defineConfig({
  entry: { index: 'src/index.ts', runtime: 'src/runtime.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // Shared code keeps its own export names, as in the core: a renamed re-export makes Turbopack add a
  // module per imported name (#84).
  outputOptions: { minifyInternalExports: false },
})
