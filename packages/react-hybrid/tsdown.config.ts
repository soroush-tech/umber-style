import { defineConfig } from 'tsdown'

// One entry for each file an export points at. The root takes its code and its declarations from
// different files: the code is the binding of the platform (`index*.ts`), the declarations are the
// shared types (`shared*.ts`).
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'index.server': 'src/index.server.ts',
    'index.native': 'src/index.native.ts',
    shared: 'src/shared.ts',
    'shared.native': 'src/shared.native.ts',
    'shared.server': 'src/shared.server.ts',
    testing: 'src/testing.ts',
  },
  format: ['esm', 'cjs'],
  dts: { cjsDefault: false },
  clean: true,
})
