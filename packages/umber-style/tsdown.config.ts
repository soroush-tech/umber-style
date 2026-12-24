import { defineConfig } from 'tsdown'

// `umber-style/react` is a re-export of the web binding, and its declarations are those of that
// re-export. `umber-style/react-hybrid` shares the same code (or, under the `react-native` condition,
// the React Native binding with a `ThemeScript` that renders nothing, `react-hybrid-native.ts`), but for the compiler it is `shared.ts` (`shared.native.ts` under `react-native`, which loads the React
// Native binding's types, and `shared.server.ts` under
// `react-server`), which holds the types both platforms share. All are entries, so each gets its code
// and its declarations; the exports map points the code at one and the declarations at the other.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    react: 'src/react.ts',
    'react.server': 'src/react.server.ts',
    'react-next': 'src/react-next.ts',
    'react-native': 'src/react-native.ts',
    'react-hybrid-native': 'src/react-hybrid-native.ts',
    'react-native-animated': 'src/react-native-animated.ts',
    vue: 'src/vue.ts',
    testing: 'src/testing.ts',
    rtl: 'src/rtl.ts',
    'is-prop-valid-react': 'src/is-prop-valid-react.ts',
    'is-prop-valid-vue': 'src/is-prop-valid-vue.ts',
    'is-prop-valid-react-native': 'src/is-prop-valid-react-native.ts',
    shared: 'src/shared.ts',
    'shared.native': 'src/shared.native.ts',
    'shared.server': 'src/shared.server.ts',
  },
  format: ['esm', 'cjs'],
  dts: { cjsDefault: false },
  // The default export of `umber-style/is-prop-valid/*` stays `exports.default` in CommonJS, as in the
  // package and as its declarations say.
  outputOptions: { exports: 'named' },
  clean: true,
})
