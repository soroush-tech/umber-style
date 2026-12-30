import { readdirSync } from 'node:fs'
import { defineConfig } from 'tsdown'

// One entry for each file an export points at.
export default defineConfig({
  entry: {
    'motion-hooks': 'src/motion-hooks.ts',
    ...Object.fromEntries(
      readdirSync(new URL('./src/hooks', import.meta.url))
        .filter((file) => file.endsWith('.ts'))
        .map((file) => [`hooks/${file.slice(0, -3)}`, `src/hooks/${file}`])
    ),
    index: 'src/index.ts',
    'is-prop-valid': 'src/is-prop-valid.ts',
    'is-prop-valid.native': 'src/is-prop-valid.native.ts',
    motion: 'src/motion.ts',
    rtl: 'src/rtl.ts',
    testing: 'src/testing.ts',
  },
  format: ['esm', 'cjs'],
  dts: { cjsDefault: false },
  // The default export of `react-hybrid-umber/is-prop-valid` stays `exports.default` in CommonJS, as in the
  // package and as its declarations say.
  outputOptions: { exports: 'named' },
  clean: true,
})
