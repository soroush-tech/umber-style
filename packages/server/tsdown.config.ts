import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    cookie: 'src/cookie.ts',
    createInstance: 'src/createInstance.ts',
    internal: 'src/internal.ts',
    request: 'src/request.ts',
  },
  format: ['esm', 'cjs'],
  dts: { cjsDefault: false },
  // The default export stays `default` in the CommonJS build too, as its declarations say.
  outputOptions: { exports: 'named' },
  clean: true,
})
