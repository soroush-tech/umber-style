import { readdirSync } from 'node:fs'
import { defineConfig } from 'tsdown'

// Every entry is a re-export of the package of one platform (`react-umber`, `vue-umber`,
// `react-native-umber`, `react-hybrid-umber`), whose export conditions pick the build and the declarations.
export default defineConfig({
  entry: {
    'react-motion-hooks': 'src/react-motion-hooks.ts',
    'vue-motion-hooks': 'src/vue-motion-hooks.ts',
    'react-native-motion-hooks': 'src/react-native-motion-hooks.ts',
    'react-hybrid-motion-hooks': 'src/react-hybrid-motion-hooks.ts',
    ...Object.fromEntries(
      readdirSync(new URL('./src/hooks', import.meta.url), { recursive: true })
        .map((file) => String(file).replaceAll('\\', '/'))
        .filter((file) => file.endsWith('.ts'))
        .map((file) => [`hooks/${file.slice(0, -3)}`, `src/hooks/${file}`])
    ),
    react: 'src/react.ts',
    'react.server': 'src/react.server.ts',
    'react-native': 'src/react-native.ts',
    'react-native-animated': 'src/react-native-animated.ts',
    vue: 'src/vue.ts',
    'react-hybrid': 'src/react-hybrid.ts',
    'react-motion': 'src/react-motion.ts',
    'react-rtl': 'src/react-rtl.ts',
    'react-is-prop-valid': 'src/react-is-prop-valid.ts',
    'react-testing': 'src/react-testing.ts',
    'vue-motion': 'src/vue-motion.ts',
    'vue-rtl': 'src/vue-rtl.ts',
    'vue-is-prop-valid': 'src/vue-is-prop-valid.ts',
    'vue-testing': 'src/vue-testing.ts',
    'react-native-motion': 'src/react-native-motion.ts',
    'react-native-rtl': 'src/react-native-rtl.ts',
    'react-native-is-prop-valid': 'src/react-native-is-prop-valid.ts',
    'react-native-testing': 'src/react-native-testing.ts',
    'react-hybrid-motion': 'src/react-hybrid-motion.ts',
    'react-hybrid-rtl': 'src/react-hybrid-rtl.ts',
    'react-hybrid-is-prop-valid': 'src/react-hybrid-is-prop-valid.ts',
    'react-hybrid-testing': 'src/react-hybrid-testing.ts',
  },
  format: ['esm', 'cjs'],
  dts: { cjsDefault: false },
  // The default export of `umber-style/<platform>/is-prop-valid` stays `exports.default` in CommonJS, as
  // in the package and as its declarations say.
  outputOptions: { exports: 'named' },
  clean: true,
})
