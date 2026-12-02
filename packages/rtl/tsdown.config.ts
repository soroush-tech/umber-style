import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // Shared code keeps its own export names, as in the core: a renamed re-export makes Turbopack add a
  // module per imported name (#84).
  outputOptions: { minifyInternalExports: false },
})
