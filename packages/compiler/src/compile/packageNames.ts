/**
 * The packages that hold the engine, or lead to it: they run in the graph of the build. Loaded by Node, each
 * would bring another copy of the engine than the one that the build reads.
 */
export const ENGINE_PACKAGES: readonly (string | RegExp)[] = [
  /^@umber-style\//,
  'umber-style',
  'react-umber',
  'vue-umber',
  'react-native-umber',
  'react-hybrid-umber',
]

/** The entries that an app may import `styled` of a binding from, by the package of the binding. */
export const STYLED_ENTRIES = {
  '@umber-style/react': [
    '@umber-style/react',
    '@umber-style/react-hybrid',
    '@umber-style/styled',
    'react-umber',
    'react-hybrid-umber',
    'umber-style/react',
    'umber-style/react-hybrid',
  ],
  '@umber-style/vue': ['@umber-style/vue', 'vue-umber', 'umber-style/vue'],
} as const satisfies Record<string, readonly string[]>

/** The package of a binding whose components can be compiled. */
export type BindingPackage = keyof typeof STYLED_ENTRIES

/** The one entry whose default export is `styled` too. */
export const DEFAULT_STYLED_ENTRY = '@umber-style/styled'
