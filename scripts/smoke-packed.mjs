// Proves that the publishable packages work as npm will hand them out, not as the workspace sees them.
//
//   pnpm build && node scripts/smoke-packed.mjs [--keep]
//
// It packs each package with `pnpm pack` (which applies `publishConfig`, as `pnpm publish` does),
// inspects each tarball, installs them all together into a temporary folder outside the workspace
// with npm, and then checks, from there:
//   - every entry and subpath loads with `import` and with `require`, and both give the same names;
//   - an entry with a default export has the same function by name, and a CommonJS file that loads
//     it as a bundler's Node interop does (the default is the whole `module.exports`) gets the
//     function by that name;
//   - the `react-server` condition gives the server build (`useTheme` and `readTheme`, no
//     `ThemeContext`, and `useMediaQuery`, `useSwitchTheme`, `CacheProvider`, `ThemeScope` and
//     `useThemeClass` as client references, loaded here with no bundler), the `react-native` condition gives the React Native binding for
//     `umber-style/react-hybrid`, and `umber-style/react` is the web binding under it (no `react-native`
//     condition on that entry);
//   - the bindings, the packages of the platforms and the umbrella share one copy of the core;
//   - each package of a platform installs alone, with no binding of another platform, and one copy of
//     the core is installed and loaded (#267);
//   - `umber-style` alone installs nothing of the family; beside the package of a platform its paths load,
//     build and type-check over one core, and without it they fail (#267);
//   - a Theme extended through one name types useTheme and styled of every name of the same styling;
//   - a styled React component renders on the server with a class and its CSS;
//   - TypeScript resolves the declarations of every entry under `moduleResolution` bundler and
//     node16, with `skipLibCheck` off, including a styled component with a typed theme;
//   - a library that merges its own registry into `Register` of the React binding (the bridge of
//     fixtures/register-bridge), and an app that fills that registry, get a typed `useTheme` from the
//     declarations of the packed tarballs, and so does the fallback bridge of that fixture, which also
//     merges a built-in theme into `Theme` while no themes are registered;
//   - `themeClass` and `when` of every binding take a theme of the app, registered or merged into `Theme`;
//   - the register chain of fixtures/register-bridge: its styling and design-system layers, built
//     from the tarballs with no annotation, hand every API to an app that registers its themes, and to
//     one that registers none;
//   - every entry of every package exports each type of the core that its declarations name (#108);
//   - the layout hook's subpaths of motion load, and their declarations type-check, with no animation
//     library installed (#309, #315);
//   - a Next.js app with no `vite` installs none, builds with `/runtime` alone and is told to add it by
//     `withUmber`, which compiles it once `vite` is there (#417);
//   - `next build` of a small app with the packed `@umber-style/turbopack-next`, over the real `next`, writes
//     the class of a component to a CSS file and leaves its rule out of the HTML, and the CommonJS build of
//     the package compiles that app and its loader gives the compiled code (#368);
//   - `nuxt build` of a small app with the packed `@umber-style/nuxt`, over the real `nuxt`, with no
//     `@umber-style/vite-vue` installed: with `compile` off the built server sends a styled page with the theme
//     script, with `compile` on it stops and says what to add, and once it is there the class of a component is
//     in a CSS file and the config of the module is type-checked (#412).
// `react-native` cannot be loaded by Node, so a stand-in package with the values the binding
// imports takes its place; the real types of `react-native` are covered by the workspace typecheck.
// `react-native-reanimated`, which the animated entry imports, cannot be either (it needs its native
// part), so a stand-in package with the four functions the entry calls takes its place too, at the
// newest version inside the entry's peer range (4.9.0): the entry is loaded, its subpath of the
// umbrella is the same value, and it translates an animation.
// `next`, the peer of `@umber-style/next`, is a stand-in too (but in the build of `@umber-style/turbopack-next`), at the newest version inside
// the peer range (16.5.3), packaged as `next` is (no exports map, `navigation.js` at its root) with the one
// hook of `navigation.js` and the one function of `headers.js` that the package imports. Node loads them
// with `require` only: an ES module cannot import `next/navigation` or `next/headers` in Node, as the
// package has no exports map; inside Next.js its bundler resolves them.
// The React binding imports no `next`: an app with none installed loads every entry of it (#351).
// The temporary folder is removed at the end, unless `--keep` is given. Needs the network (npm).
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findLostDirectives, findMovedFunctions, isShippedSource } from './client-directives.mjs'
import { measureReachable } from './client-size.mjs'
import { readLinks } from './docs-check.mjs'
import { pickPreviousPatch } from './previous-patch.mjs'
import { findUnexportedCoreTypes } from './public-types.mjs'
import { findMinifiedExports } from './shared-exports.mjs'
import { listPublishedRanges } from './versions-check.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const shouldKeep = process.argv.includes('--keep')
// Where each package lives, in the order they are published.
// The most bytes the React binding's client entry and its imports may take before minification
// (client-size.md): 12,000 bytes more than 0.9.1 still loaded no extra script, 16,000 did.
const REACT_CLIENT_LIMIT = 55_000

// The entries of a package that add one component to the API of another (the subpath of the umbrella for
// the registry of Next.js, the animated driver; the `./next` placeholder of the React binding) or are
// for sibling packages only (the internal entry of the React binding): each names the core's types of its own declarations only (public-types.md).
const SECONDARY_ENTRIES = [
  './internal',
  './next',
  './animated',
  './react-native/animated',
  './testing',
]

const PACKAGES = [
  { dir: 'core', name: '@umber-style/core' },
  { dir: 'cache', name: '@umber-style/cache' },
  { dir: 'server', name: '@umber-style/server' },
  { dir: 'css', name: '@umber-style/css' },
  { dir: 'rtl', name: '@umber-style/rtl' },
  { dir: 'motion', name: '@umber-style/motion' },
  { dir: 'is-prop-valid', name: '@umber-style/is-prop-valid' },
  { dir: 'eslint-plugin', name: '@umber-style/eslint-plugin' },
  { dir: 'react', name: '@umber-style/react' },
  { dir: 'next', name: '@umber-style/next' },
  { dir: 'vite-react', name: '@umber-style/vite-react' },
  { dir: 'vite-vue', name: '@umber-style/vite-vue' },
  { dir: 'turbopack-next', name: '@umber-style/turbopack-next' },
  { dir: 'styled', name: '@umber-style/styled' },
  { dir: 'react-native', name: '@umber-style/react-native' },
  { dir: 'vue', name: '@umber-style/vue' },
  { dir: 'nuxt', name: '@umber-style/nuxt' },
  { dir: 'react-hybrid', name: '@umber-style/react-hybrid' },
  // The package of each platform: after the bindings, before the umbrella that re-exports them.
  { dir: 'react-umber', name: 'react-umber' },
  { dir: 'vue-umber', name: 'vue-umber' },
  { dir: 'react-native-umber', name: 'react-native-umber' },
  { dir: 'react-hybrid-umber', name: 'react-hybrid-umber' },
  { dir: 'umber-style', name: 'umber-style' },
]
// Every value the main entry of the core exports: what an app uses (the table of docs/plain-javascript.md).
const CORE_EXPORTS = [
  'DEFAULT_SCOPING',
  'NO_THEME_MESSAGE',
  'RULE_LAYERS',
  'STATE_SELECTORS',
  'add',
  'alpha',
  'asIs',
  'at',
  'compileRules',
  'createCache',
  'createDomSheet',
  'createEngine',
  'createLazyEngine',
  'createMemorySheet',
  'createStyleTag',
  'createTokens',
  'defineTheme',
  'deg',
  'divide',
  'em',
  'extractPageStyleParts',
  'extractPageStyles',
  'fallback',
  'findEntryCache',
  'findMissingPaths',
  'findMissingStyles',
  'globalStyles',
  'isAlphaColor',
  'isDevelopment',
  'isLiveValue',
  'isSheetEntry',
  'isThemedSheet',
  'keyframes',
  'markValue',
  'mergeDeep',
  'mergeStyles',
  'ms',
  'multiply',
  'negate',
  'px',
  'readLabel',
  'readState',
  'rem',
  's',
  'setNonceSource',
  'state',
  'subtract',
  'themeAttributes',
  'themeScript',
  'turn',
  'em',
  'val',
  'variable',
]
// Every value of the internal entry of the core: what the bindings and the other packages share.
const CORE_INTERNAL_EXPORTS = [
  'EMPTY_THEME',
  'PAGE_SWITCH_KEY',
  'ROOT_SELECTOR',
  'SYSTEM_THEME',
  'addTarget',
  'applyEntries',
  'assertAlphaInput',
  'attachLiveNames',
  'callCheckedStyle',
  'completeThemeSet',
  'composeMapProps',
  'createComponentSelector',
  'createComponentWrappers',
  'createConfiguration',
  'createConfiguredEngine',
  'createCssEntry',
  'createDeferredObject',
  'createDeferredRecord',
  'createDeferredStyle',
  'createDeferredThemedSheet',
  'createGlobalMarker',
  'createInputMemo',
  'createLazyFunction',
  'createLazyRecord',
  'createLazyStyled',
  'createLiveText',
  'createLiveValue',
  'createNestedSetBlocks',
  'createNoSchemeGuard',
  'createNonceAttribute',
  'createRootSetBlocks',
  'createSchemeKey',
  'createScopeClassName',
  'createScopeRule',
  'createSheetCreator',
  'createSheetEntry',
  'createStyleEngine',
  'createStyleSelector',
  'createThemeClass',
  'createThemeClassName',
  'createThemeGuard',
  'createThemeId',
  'createThemeKey',
  'createThemeNameKey',
  'createThemeRule',
  'createThemeSetRules',
  'createThemedSheet',
  'declareLiveValue',
  'defineLazyStatics',
  'findCache',
  'flattenStyle',
  'forwardProps',
  'getBoundaryClass',
  'getSchemeClass',
  'hashString',
  'hasChoiceReader',
  'insertGlobalSets',
  'isLivePercent',
  'isMarkedValue',
  'isPlainObject',
  'isSameConfiguration',
  'isStyledTag',
  'isTemplateStrings',
  'mergeTheme',
  'orderBreakpoints',
  'parseKeyframesTemplate',
  'parseStyleTemplate',
  'pickServerTheme',
  'prepareStyled',
  'readAsAttached',
  'readCondition',
  'readConfigurationOptions',
  'readConfigurationUse',
  'readDefaultName',
  'readDeviceDark',
  'readGivenChoice',
  'readEntrySource',
  'readImplicitDefault',
  'readKeyframesSteps',
  'readKnownName',
  'readLiveNames',
  'readLiveReference',
  'readNonceSource',
  'readPageNonce',
  'readSharedState',
  'readShownName',
  'readStaticTemplate',
  'readStyleArguments',
  'readStyledDefinition',
  'readSwitchAttribute',
  'readSwitchKey',
  'readThemeModes',
  'readThemeOrEmpty',
  'readThemeSet',
  'readThemeSetDraft',
  'readThemedSource',
  'readChoiceEntries',
  'readRecordedChoices',
  'readRenderChoices',
  'recordRenderedRoot',
  'rejectFunctions',
  'rejectThemedEntries',
  'resolveThemeInput',
  'rootLiveNames',
  'splitLeading',
  'themeSwitch',
  'themeSwitchScript',
  'toChoiceKey',
  'toDeclarationText',
  'toRgba',
  'watchDeviceScheme',
  'withTagShorthands',
  'writeLiveValue',
]
// The names every entry of the package must export, and that the ESM and CJS builds must agree on.
const ENTRIES = {
  '@umber-style/core': CORE_EXPORTS,
  '@umber-style/core/internal': CORE_INTERNAL_EXPORTS,
  '@umber-style/cache': ['default', 'createCache'],
  '@umber-style/server/create-instance': ['default', 'createInstance'],
  '@umber-style/server/cookie': ['readThemeChoices', 'themeCookie'],
  '@umber-style/server/internal': ['setChoiceSource'],
  '@umber-style/server/request': ['withThemeCookies'],
  '@umber-style/next/cookie': ['readThemeChoices', 'themeCookie'],
  '@umber-style/css': [
    'css',
    'cx',
    'keyframes',
    'injectGlobal',
    'cache',
    'sheet',
    'flush',
    'hydrate',
    'getRegisteredStyles',
    'merge',
  ],
  '@umber-style/css/create-instance': ['default', 'createInstance'],
  '@umber-style/rtl': ['rtl', 'dir'],
  '@umber-style/vite-react': ['umber'],
  '@umber-style/vite-react/runtime': ['compiled', 'leaveOut', 'registerCompiled', 'withPlan'],
  '@umber-style/vite-vue': ['umber'],
  // A module of Nuxt: what it does is checked in the build of a Nuxt app below.
  '@umber-style/nuxt': ['default', 'umberModule'],
  '@umber-style/vite-vue/runtime': ['compiled', 'leaveOut', 'registerCompiled', 'withPlan'],
  '@umber-style/turbopack-next': ['withUmber'],
  '@umber-style/turbopack-next/runtime': ['compiled', 'registerLinked', 'withPlan'],
  // A loader of a bundler: its API is the default export, which is called in the build of a Next.js app below.
  '@umber-style/turbopack-next/loader': [],
  '@umber-style/eslint-plugin': ['default', 'plugin', 'createRule', 'isUmberSource'],
  '@umber-style/motion': [
    'animation',
    'animations',
    'anticipate',
    'bounce',
    'bounces',
    'circIn',
    'circInOut',
    'circOut',
    'circOutIn',
    'clamp',
    'cubicBezier',
    'cubicIn',
    'cubicInOut',
    'cubicOut',
    'cubicOutIn',
    'easeIn',
    'easeInBack',
    'easeInOut',
    'easeInOutBack',
    'easeOut',
    'easeOutBack',
    'evaluate',
    'expoIn',
    'expoInOut',
    'expoOut',
    'expoOutIn',
    'fromCss',
    'hold',
    'interpolate',
    'linear',
    'mirrorEasing',
    'mix',
    'observeInView',
    'on',
    'overshoot',
    'overshoots',
    'progress',
    'progressAt',
    'quadIn',
    'quadInOut',
    'quadOut',
    'quadOutIn',
    'quartIn',
    'quartInOut',
    'quartOut',
    'quartOutIn',
    'quintIn',
    'quintInOut',
    'quintOut',
    'quintOutIn',
    'reverseEasing',
    'scroll',
    'scrollTimeline',
    'sineIn',
    'sineInOut',
    'sineOut',
    'sineOutIn',
    'spring',
    'springs',
    'stagger',
    'steps',
    'timelineScope',
    'toCss',
    'toggle',
    'transition',
    'transitions',
    'view',
    'viewTimeline',
    'wiggle',
    'wiggles',
    'wrap',
  ],
  '@umber-style/motion/react': [
    'useAnimate',
    'useInView',
    'useMotionValue',
    'useSpringValue',
    'useToggle',
    'useTransformValue',
  ],
  '@umber-style/motion/vue': [
    'useAnimate',
    'useInView',
    'useMotionValue',
    'useSpringValue',
    'useToggle',
    'useTransformValue',
  ],
  '@umber-style/motion/react-native': [
    'useAnimate',
    'useInView',
    'useLayoutTransition',
    'useMotionValue',
    'useScrollProgress',
    'useSpringValue',
    'useTimelineProgress',
    'useToggle',
    'useTransformValue',
  ],
  '@umber-style/motion/react-native/layout': ['useLayoutTransition'],
  '@umber-style/motion/react-hybrid': [
    'useAnimate',
    'useInView',
    'useLayoutTransition',
    'useMotionValue',
    'useScrollProgress',
    'useSpringValue',
    'useTimelineProgress',
    'useToggle',
    'useTransformValue',
  ],
  '@umber-style/motion/react-hybrid/layout': ['useLayoutTransition'],
  '@umber-style/is-prop-valid/react': ['default', 'isPropValid'],
  '@umber-style/is-prop-valid/vue': ['default', 'isPropValid'],
  '@umber-style/is-prop-valid/react-native': ['default', 'isPropValid'],
  '@umber-style/react': [
    'createStyle',
    'styled',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'ThemeScript',
    'themeScript',
    'themeAttributes',
    'useCache',
    'useTheme',
    'withTheme',
    'withStyle',
    'StyleSheet',
    'at',
    'state',
    'Global',
    'Direction',
    'keyframes',
    'css',
    'createCache',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  '@umber-style/styled': ['default', 'styled'],
  '@umber-style/react-native': [
    'createStyle',
    'state',
    'styled',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'useTheme',
    'withTheme',
    'withStyle',
    'StyleSheet',
    'Global',
    'Direction',
    'keyframes',
    'css',
    'createCache',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  '@umber-style/vue': [
    'createStyle',
    'state',
    'styled',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'ThemeScript',
    'themeScript',
    'themeAttributes',
    'useCache',
    'useTheme',
    'StyleSheet',
    'Global',
    'Direction',
    'keyframes',
    'css',
    'createCache',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  '@umber-style/react-hybrid': [
    'createStyle',
    'styled',
    'useStyleValue',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'StyleSheet',
    'withTheme',
    'withStyle',
    'Global',
    'keyframes',
    'css',
    'createCache',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  '@umber-style/react-hybrid/testing': ['resetForTests'],
  'umber-style/react-hybrid': [
    'createStyle',
    'styled',
    'useStyleValue',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'StyleSheet',
    'withTheme',
    'withStyle',
    'Global',
    'keyframes',
    'css',
    'createCache',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  'umber-style/react': [
    'createStyle',
    'styled',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'StyleSheet',
    'withTheme',
    'withStyle',
    'Global',
    'keyframes',
    'css',
    'createCache',
    'useStyleValue',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  'umber-style/react-native': [
    'createStyle',
    'styled',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'useTheme',
    'withTheme',
    'withStyle',
    'Global',
    'css',
    'createCache',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  'umber-style/vue': [
    'createStyle',
    'styled',
    'ThemeProvider',
    'useSwitchTheme',
    'useSelectTheme',
    'useTheme',
    'Global',
    'css',
    'createCache',
    'variable',
    'fallback',
    'val',
    'asIs',
    'defineTheme',
    'rem',
    'px',
    'ms',
    's',
    'deg',
    'turn',
    'em',
  ],
  '@umber-style/react-native/animated': ['animated'],
  'umber-style/react-native/animated': ['animated'],
  // The testing entries: `resetForTests`, the core's function under every name.
  '@umber-style/core/testing': ['resetForTests'],
  '@umber-style/react/testing': ['resetForTests'],
  '@umber-style/react/internal': [
    'ChoicesRoot',
    'createRegistryStore',
    'getRegistryContext',
    'markRegistryRendered',
    'registerTexts',
  ],
  '@umber-style/react/next': ['StyleRegistry'],
  '@umber-style/react-native/testing': ['resetForTests'],
  '@umber-style/vue/testing': ['resetForTests'],
  // The subpaths that re-export a package: the names of the package, a default export included.
}
// Each entry of the package of a platform, and the entry it re-exports: the same names, and the very
// same values (#267).
const PLATFORM_ENTRIES = {
  'react-umber': '@umber-style/react',
  'react-umber/motion': '@umber-style/motion',
  'react-umber/motion/hooks': '@umber-style/motion/react',
  'react-umber/rtl': '@umber-style/rtl',
  'react-umber/is-prop-valid': '@umber-style/is-prop-valid/react',
  'react-umber/testing': '@umber-style/core/testing',
  'vue-umber': '@umber-style/vue',
  'vue-umber/motion': '@umber-style/motion',
  'vue-umber/motion/hooks': '@umber-style/motion/vue',
  'vue-umber/rtl': '@umber-style/rtl',
  'vue-umber/is-prop-valid': '@umber-style/is-prop-valid/vue',
  'vue-umber/testing': '@umber-style/core/testing',
  'react-native-umber': '@umber-style/react-native',
  'react-native-umber/animated': '@umber-style/react-native/animated',
  'react-native-umber/motion': '@umber-style/motion',
  'react-native-umber/motion/hooks': '@umber-style/motion/react-native',
  'react-native-umber/rtl': '@umber-style/rtl',
  'react-native-umber/is-prop-valid': '@umber-style/is-prop-valid/react-native',
  'react-native-umber/testing': '@umber-style/core/testing',
  'react-hybrid-umber': '@umber-style/react-hybrid',
  'react-hybrid-umber/motion': '@umber-style/motion',
  'react-hybrid-umber/motion/hooks': '@umber-style/motion/react-hybrid',
  'react-hybrid-umber/rtl': '@umber-style/rtl',
  'react-hybrid-umber/is-prop-valid': '@umber-style/is-prop-valid/react',
  'react-hybrid-umber/testing': '@umber-style/react-hybrid/testing',
  // The paths of the umbrella: each is the path of the package of its platform (#267).
  'umber-style/react/motion': 'react-umber/motion',
  'umber-style/react/motion/hooks': 'react-umber/motion/hooks',
  'umber-style/react/rtl': 'react-umber/rtl',
  'umber-style/react/is-prop-valid': 'react-umber/is-prop-valid',
  'umber-style/react/testing': 'react-umber/testing',
  'umber-style/vue/motion': 'vue-umber/motion',
  'umber-style/vue/motion/hooks': 'vue-umber/motion/hooks',
  'umber-style/vue/rtl': 'vue-umber/rtl',
  'umber-style/vue/is-prop-valid': 'vue-umber/is-prop-valid',
  'umber-style/vue/testing': 'vue-umber/testing',
  'umber-style/react-native/motion': 'react-native-umber/motion',
  'umber-style/react-native/motion/hooks': 'react-native-umber/motion/hooks',
  'umber-style/react-native/rtl': 'react-native-umber/rtl',
  'umber-style/react-native/is-prop-valid': 'react-native-umber/is-prop-valid',
  'umber-style/react-native/testing': 'react-native-umber/testing',
  'umber-style/react-hybrid/motion': 'react-hybrid-umber/motion',
  'umber-style/react-hybrid/motion/hooks': 'react-hybrid-umber/motion/hooks',
  'umber-style/react-hybrid/rtl': 'react-hybrid-umber/rtl',
  'umber-style/react-hybrid/is-prop-valid': 'react-hybrid-umber/is-prop-valid',
  'umber-style/react-hybrid/testing': 'react-hybrid-umber/testing',
}
for (const [specifier, source] of Object.entries(PLATFORM_ENTRIES))
  ENTRIES[specifier] = ENTRIES[source]
// Each motion hook has a path of its own in the package of every platform and in the umbrella: the hook
// by name, the very function of the entry of motion that has it. `useLayoutTransition` is the one of the
// layout entry, which needs no animation library.
const WEB_HOOKS = [
  'useAnimate',
  'useInView',
  'useMotionValue',
  'useSpringValue',
  'useToggle',
  'useTransformValue',
]
const NATIVE_HOOKS = [
  ...WEB_HOOKS,
  'useLayoutTransition',
  'useScrollProgress',
  'useTimelineProgress',
]
const PLATFORM_HOOKS = [
  ['react', 'react-umber', '@umber-style/motion/react', WEB_HOOKS],
  ['vue', 'vue-umber', '@umber-style/motion/vue', WEB_HOOKS],
  ['react-native', 'react-native-umber', '@umber-style/motion/react-native', NATIVE_HOOKS],
  ['react-hybrid', 'react-hybrid-umber', '@umber-style/motion/react-hybrid', NATIVE_HOOKS],
]
// Each path of one hook, with the hook and the entry of motion it comes from.
const HOOK_ENTRIES = PLATFORM_HOOKS.flatMap(([platform, umbrella, entry, hooks]) =>
  hooks.flatMap((hook) =>
    [umbrella, `umber-style/${platform}`].map((base) => ({
      specifier: `${base}/motion/hooks/${hook}`,
      hook,
      source: hook === 'useLayoutTransition' ? `${entry}/layout` : entry,
    }))
  )
)
for (const { specifier, hook } of HOOK_ENTRIES) ENTRIES[specifier] = [hook]
// Each entry with a default export, and the name it also exports that function by: a CommonJS build
// of a library imports it by that name, since its interop takes the whole `module.exports` as the
// default.
const NAMED_DEFAULTS = {
  '@umber-style/styled': 'styled',
  '@umber-style/nuxt': 'umberModule',
  '@umber-style/cache': 'createCache',
  '@umber-style/server/create-instance': 'createInstance',
  '@umber-style/css/create-instance': 'createInstance',
  '@umber-style/is-prop-valid/react': 'isPropValid',
  '@umber-style/is-prop-valid/vue': 'isPropValid',
  '@umber-style/is-prop-valid/react-native': 'isPropValid',
  'react-umber/is-prop-valid': 'isPropValid',
  'vue-umber/is-prop-valid': 'isPropValid',
  'react-native-umber/is-prop-valid': 'isPropValid',
  'react-hybrid-umber/is-prop-valid': 'isPropValid',
  'umber-style/react/is-prop-valid': 'isPropValid',
  'umber-style/vue/is-prop-valid': 'isPropValid',
  'umber-style/react-native/is-prop-valid': 'isPropValid',
  'umber-style/react-hybrid/is-prop-valid': 'isPropValid',
}

const isWindows = process.platform === 'win32'
const failures = []
const fail = (message) => {
  failures.push(message)
  console.error(`FAIL ${message}`)
}
const pass = (message) => console.log(`ok   ${message}`)
const check = (condition, message) => (condition ? pass(message) : fail(message))

/**
 * Runs a command; the output goes to the console only when it fails. On Windows npm, npx and pnpm
 * are scripts, which only a shell starts: the line is quoted here, as one string.
 */
const run = (command, args, options = {}) => {
  const needsShell = isWindows && ['npm', 'npx', 'pnpm'].includes(command)
  const result = needsShell
    ? spawnSync([command, ...args.map((arg) => JSON.stringify(arg))].join(' '), {
        encoding: 'utf8',
        shell: true,
        ...options,
      })
    : spawnSync(command, args, { encoding: 'utf8', ...options })
  return { isOk: result.status === 0, out: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}
const readOutput = (result, what) => {
  if (result.isOk) return result.out
  console.error(result.out)
  throw new Error(`${what} failed`)
}

/** An exports map with each `*` subpath written out, one for each file that the pattern names under `root`. */
const expandPatterns = (map, root) =>
  Object.fromEntries(
    Object.entries(map ?? {}).flatMap(([key, target]) => {
      if (!key.includes('*')) return [[key, target]]
      const [{ path }] = listLeaves(target)
      const [before, after] = path.split('*')
      return readdirSync(join(root, before))
        .filter((file) => file.endsWith(after))
        .map((file) => file.slice(0, -after.length))
        .map((name) => [
          key.replace('*', name),
          JSON.parse(JSON.stringify(target).replaceAll('*', name)),
        ])
    })
  )
/** Every string in a package.json field (an exports map, a path), with its place. */
const listLeaves = (value, place = []) =>
  typeof value === 'string'
    ? [{ place: place.join('.'), path: value }]
    : Object.entries(value ?? {}).flatMap(([key, child]) => listLeaves(child, [...place, key]))

// 0. Each sibling a package depends on is declared `workspace:*`, which publishes exactly its version,
// on every channel (#143): one copy of the core, the family moves together. devDependencies never
// reach a consumer and are not read.
const SIBLINGS = new Set(PACKAGES.map(({ name }) => name))
const readManifest = (dir) =>
  JSON.parse(readFileSync(join(repoRoot, 'packages', dir, 'package.json'), 'utf8'))
const listSiblingRanges = (pkg) => listPublishedRanges(pkg).filter(({ name }) => SIBLINGS.has(name))
// The private packages of the workspace (@umber-style/compiler, @umber-style/eslint-config): not on npm, so no
// packed manifest and no built file names one.
const PRIVATE_NAMES = readdirSync(join(repoRoot, 'packages'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => readManifest(entry.name))
  .filter((manifest) => manifest.private === true)
  .map((manifest) => manifest.name)
for (const { dir, name } of PACKAGES) {
  const pkg = readManifest(dir)
  for (const { field, name: sibling, range } of listSiblingRanges(pkg)) {
    check(range === 'workspace:*', `${name}: ${field} ${sibling} is workspace:* (${range})`)
  }
}

for (const { dir } of PACKAGES) {
  if (!existsSync(join(repoRoot, 'packages', dir, 'dist'))) {
    console.error(`packages/${dir}/dist is missing: run \`pnpm build\` first.`)
    process.exit(1)
  }
}

const work = mkdtempSync(join(tmpdir(), 'umber-smoke-'))
const tarballs = join(work, 'tarballs')
const extracted = join(work, 'extracted')
const consumer = join(work, 'consumer')
mkdirSync(tarballs)
mkdirSync(extracted)
mkdirSync(consumer)

try {
  // 1. Pack, and inspect what is in each tarball.
  const files = {}
  for (const { dir, name } of PACKAGES) {
    readOutput(
      run('pnpm', ['pack', '--pack-destination', tarballs], {
        cwd: join(repoRoot, 'packages', dir),
      }),
      `pnpm pack ${name}`
    )
    const file = readdirSync(tarballs).find(
      (entry) => !Object.values(files).includes(entry) && entry.endsWith('.tgz')
    )
    files[name] = file
    const into = join(extracted, dir)
    mkdirSync(into)
    // Relative paths: a drive letter in an argument makes GNU tar look for a remote host.
    readOutput(
      run('tar', ['-xzf', file, '-C', `../extracted/${dir}`], { cwd: tarballs }),
      `tar ${file}`
    )
    const root = join(into, 'package')
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    // A package with no root entry (`is-prop-valid`) has no main, module or types to point at.
    const hasRoot = '.' in (pkg.exports ?? {})
    const paths = [
      ...listLeaves(expandPatterns(pkg.exports, root)),
      ...['main', 'module', 'types']
        .filter((key) => hasRoot || pkg[key] !== undefined)
        .map((key) => ({ place: key, path: pkg[key] })),
    ]
    check(pkg.private !== true, `${name}: not private`)
    check(
      paths.every(({ path }) => path.startsWith('./dist/')),
      `${name}: exports, main, module and types all point at dist`
    )
    check(
      paths.every(({ path }) => existsSync(join(root, path))),
      `${name}: every file that exports names is in the tarball`
    )
    check(!JSON.stringify(pkg).includes('/src/'), `${name}: no reference to src`)
    check(
      existsSync(join(root, 'LICENSE')) && existsSync(join(root, 'README.md')),
      `${name}: LICENSE and README.md are in the tarball`
    )
    // A relative link in a README breaks on npm, where the page is not in the repository.
    check(
      readLinks(readFileSync(join(root, 'README.md'), 'utf8')).every(
        (target) => target.startsWith('#') || /^https?:/ //.test(target)
      ),
      `${name}: no relative link in its README`
    )
    check(
      listPublishedRanges(pkg).every(({ range }) => !range.startsWith('workspace:')),
      `${name}: no workspace range left in its dependencies`
    )
    for (const { field, name: sibling, range } of listSiblingRanges(pkg)) {
      const version = readManifest(PACKAGES.find((entry) => entry.name === sibling).dir).version
      check(
        range === version,
        `${name}: ${field} ${sibling} is published as exactly ${version}, no ^ or ~ (${range})`
      )
    }
    const other = readdirSync(root).filter(
      (entry) => !['dist', 'LICENSE', 'README.md', 'package.json', 'release-notes'].includes(entry)
    )
    check(
      other.length === 0,
      `${name}: the tarball holds only dist, LICENSE, README.md, release-notes, package.json`
    )
    // The notes of the version it is (#263): of its target, because an alpha or rc (`0.21.0-alpha.0`)
    // ships the one notes file of its target (`0.21.0.md`). And a manifest that names nothing private:
    // no devDependencies, which would name the private @umber-style/eslint-config.
    const target = pkg.version.replace(/-.*$/, '')
    check(
      existsSync(join(root, 'release-notes', `${target}.md`)),
      `${name}: release-notes/${target}.md is in the tarball`
    )
    check(
      pkg.devDependencies === undefined &&
        !PRIVATE_NAMES.some((privateName) => JSON.stringify(pkg).includes(privateName)),
      `${name}: the packed manifest has no devDependencies and names no private package`
    )
    // The code of a private package is bundled: an import or a type of its name would not resolve.
    const named = readdirSync(join(root, 'dist'), { recursive: true })
      .filter((file) => /\.(mjs|cjs|d\.mts|d\.cts)$/.test(file))
      .filter((file) => {
        const text = readFileSync(join(root, 'dist', file), 'utf8')
        return PRIVATE_NAMES.some((privateName) => text.includes(privateName))
      })
    check(
      named.length === 0,
      `${name}: no file of dist names a private package${named.length > 0 ? ` (${named.join(', ')})` : ''}`
    )
    // `next` is the peer of `@umber-style/next` alone (#351).
    if (name === '@umber-style/react') {
      check(
        listPublishedRanges(pkg).every((entry) => entry.name !== 'next'),
        `${name}: no dependency and no peer on next`
      )
    }
    // Every type of the core that an entry's declarations name is exported by that entry, so a library
    // that depends on this package alone can hand an API on as a value (#108). The core is the source.
    if (name !== '@umber-style/core') {
      const declarations = new Map()
      for (const { place, path } of paths.filter(({ path }) => path.endsWith('.d.mts'))) {
        const isSecondary = SECONDARY_ENTRIES.some((entry) => place.startsWith(`${entry}.`))
        declarations.set(path, isSecondary)
      }
      for (const [path, isShallow] of declarations) {
        const missing = findUnexportedCoreTypes(
          join(root, path),
          (file) => readFileSync(file, 'utf8'),
          { isShallow }
        )
        const found = missing.length > 0 ? ` (${missing.join(', ')})` : ''
        check(
          missing.length === 0,
          `${name}: ${path} exports every type of the core that its declarations name${found}`
        )
      }
    }
    // `next/headers` is in the server components build of `./cookie` only: a browser bundle gets the other.
    if (name === '@umber-style/next') {
      for (const format of ['mjs', 'cjs']) {
        const namesHeaders = (file) =>
          readFileSync(join(root, 'dist', `${file}.${format}`), 'utf8').includes('next/headers')
        check(
          namesHeaders('cookie.server') && !namesHeaders('cookie'),
          `${name}: next/headers is imported by cookie.server.${format} and not by cookie.${format}`
        )
        // The server components build of `.` imports the client one and never bundles it, and the client
        // one keeps its directive: without it the registry would be rendered as a server component.
        const read = (file) => readFileSync(join(root, 'dist', `${file}.${format}`), 'utf8')
        check(
          read('index').startsWith("'use client'") || read('index').startsWith('"use client"'),
          `${name}: index.${format} starts with 'use client'`
        )
        check(
          read('index.server').includes(`./index.${format}`) &&
            !read('index.server').includes('useServerInsertedHTML'),
          `${name}: index.server.${format} imports index.${format} and holds no registry of its own`
        )
      }
    }
    // An ES module no export points at is code the entries share: it keeps its own export names, as
    // a renamed re-export makes Turbopack add a module per imported name (#84).
    const entryFiles = new Set(paths.map(({ path }) => join(root, path)))
    const minified = readdirSync(join(root, 'dist'), { recursive: true })
      .filter((file) => file.endsWith('.mjs'))
      .map((file) => join(root, 'dist', file))
      .filter((file) => !entryFiles.has(file))
      .flatMap((file) => findMinifiedExports(readFileSync(file, 'utf8')))
    const found = minified.length > 0 ? ` (${minified.join(', ')})` : ''
    check(
      minified.length === 0,
      `${name}: no shared chunk exports a name renamed to a minified one${found}`
    )
    // A source file that starts with 'use client' is one a server component of the App Router imports
    // and renders; its built files keep the directive only while the build writes one file for each
    // source (#148). The fixtures run on source, so only the tarball can show it lost.
    const src = join(repoRoot, 'packages', dir, 'src')
    const sources = readdirSync(src, { recursive: true })
      .map((file) => file.replaceAll('\\', '/'))
      .filter(isShippedSource)
    const directives = findLostDirectives(
      sources,
      (file) => readFileSync(join(src, file), 'utf8'),
      (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : undefined)
    )
    if (directives.checked > 0) {
      const lost = directives.lost.length > 0 ? ` (${directives.lost.join(', ')})` : ''
      check(
        directives.lost.length === 0,
        `${name}: 'use client' is kept in .mjs and .cjs (source files with it: ${directives.checked})${lost}`
      )
    }
    // The component that a server renders for `on('enter')` has to be in the file that has the directive:
    // the shared code of motion imports it from there (#394).
    if (name === '@umber-style/motion') {
      const moved = findMovedFunctions('InViewStarter.ts', 'InViewStarter', (file) =>
        existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : undefined
      )
      const found = moved.length > 0 ? ` (not in ${moved.join(', ')})` : ''
      check(
        moved.length === 0,
        `${name}: InViewStarter is in the .mjs and .cjs that say 'use client'${found}`
      )
    }
    // The client entry of the React binding and the files it imports, before minification: past
    // about 55,000 bytes the code a root layout and its client components share gets a chunk of its
    // own on Next.js, one more script on every page (#102).
    if (name === '@umber-style/react') {
      const { bytes } = measureReachable(join(root, 'dist', 'index.mjs'), (file) =>
        readFileSync(file, 'utf8')
      )
      check(
        bytes <= REACT_CLIENT_LIMIT,
        `${name}: the client entry and its imports are ${bytes} bytes, at most ${REACT_CLIENT_LIMIT}`
      )
    }
  }

  // 2. A consumer outside the workspace: the tarballs, resolving each other, and their peers.
  const readVersion = (dir, field, name) =>
    JSON.parse(readFileSync(join(repoRoot, 'packages', dir, 'package.json'), 'utf8'))[field][name]
  const direct = Object.fromEntries(
    Object.entries(files).map(([name, file]) => [name, `file:./tarballs/${file}`])
  )
  mkdirSync(join(consumer, 'tarballs'))
  for (const file of Object.values(files))
    cpSync(join(tarballs, file), join(consumer, 'tarballs', file))
  // The stand-in for `react-native`, which Node cannot load.
  const stub = join(consumer, 'react-native-stub')
  mkdirSync(stub)
  writeFileSync(
    join(stub, 'package.json'),
    JSON.stringify({
      name: 'react-native',
      version: '0.89.1',
      main: 'index.js',
      types: 'index.d.ts',
    })
  )
  writeFileSync(
    join(stub, 'index.js'),
    [
      'exports.Appearance = { getColorScheme: () => "light", addChangeListener: () => ({ remove() {} }) }',
      'exports.StyleSheet = { create: (styles) => styles, flatten: (style) => style, hairlineWidth: 1 }',
      'exports.Dimensions = { get: () => ({ width: 400, height: 800, scale: 1, fontScale: 1 }), addEventListener: () => ({ remove() {} }) }',
      'exports.AccessibilityInfo = { isReduceMotionEnabled: () => Promise.resolve(false), addEventListener: () => ({ remove() {} }) }',
      'exports.Pressable = function Pressable() { return null }',
      'exports.View = function View() { return null }',
      'exports.Text = function Text() { return null }',
      'exports.useWindowDimensions = () => ({ width: 400, height: 800, scale: 1, fontScale: 1 })',
      '',
    ].join('\n')
  )
  writeFileSync(
    join(stub, 'index.d.ts'),
    [
      'export interface ViewStyle { padding?: number | string; margin?: number | string; backgroundColor?: string; opacity?: number; color?: string }',
      'export interface TextStyle extends ViewStyle { fontSize?: number }',
      'export interface ImageStyle extends ViewStyle { resizeMode?: string }',
      'export const Appearance: { getColorScheme(): "light" | "dark" | null | undefined; addChangeListener(listener: (preferences: { colorScheme: "light" | "dark" | null | undefined }) => void): { remove(): void } }',
      'export const StyleSheet: { create<T>(styles: T): T; flatten<T>(style: T): T; hairlineWidth: number }',
      'export const Dimensions: { get(dimension: string): { width: number; height: number; scale: number; fontScale: number }; addEventListener(type: "change", handler: Function): { remove(): void } }',
      'export const AccessibilityInfo: { isReduceMotionEnabled(): Promise<boolean>; addEventListener(eventName: "reduceMotionChanged", handler: (isEnabled: boolean) => void): { remove(): void } }',
      'export function Pressable(props: { style?: unknown; children?: unknown }): null',
      'export function View(props: { style?: unknown; children?: unknown }): null',
      'export function Text(props: { style?: unknown; children?: unknown }): null',
      'export function useWindowDimensions(): { width: number; height: number; scale: number; fontScale: number }',
      '',
    ].join('\n')
  )
  // The stand-in for `next`: its package as it is, with the one hook the package imports. The hook keeps the
  // callback it is given, which the check of the registry calls as the framework does on a flush.
  const nextStub = join(consumer, 'next-stub')
  mkdirSync(nextStub)
  writeFileSync(
    join(nextStub, 'package.json'),
    JSON.stringify({ name: 'next', version: '16.5.3', main: 'index.js', types: 'index.d.ts' })
  )
  writeFileSync(join(nextStub, 'index.js'), '')
  // The one type that the declarations of `@umber-style/turbopack-next` name.
  writeFileSync(
    join(nextStub, 'index.d.ts'),
    'export interface NextConfig { [key: string]: unknown }\n'
  )
  writeFileSync(
    join(nextStub, 'navigation.js'),
    'exports.useServerInsertedHTML = function useServerInsertedHTML(callback) { (globalThis.insertedHtml ??= []).push(callback) }\n'
  )
  writeFileSync(
    join(nextStub, 'navigation.d.ts'),
    'export declare function useServerInsertedHTML(callback: () => unknown): void\n'
  )
  // The store of a request that has one theme cookie, as `cookies` of `next/headers` gives it.
  writeFileSync(
    join(nextStub, 'headers.js'),
    "exports.cookies = async () => ({ toString: () => 'umber.umber-theme=dark' })\n"
  )
  // The stand-in for `react-native-reanimated`, which Node cannot load either.
  const reanimated = join(consumer, 'reanimated-stub')
  mkdirSync(reanimated)
  writeFileSync(
    join(reanimated, 'package.json'),
    JSON.stringify({
      name: 'react-native-reanimated',
      version: '4.9.0',
      main: 'index.js',
      types: 'index.d.ts',
    })
  )
  writeFileSync(
    join(reanimated, 'index.js'),
    [
      'exports.createAnimatedComponent = (component) => component',
      'exports.css = { keyframes: (steps) => ({ cssRules: steps, cssText: JSON.stringify(steps), length: Object.keys(steps).length, name: "REA-CSS-0" }) }',
      'exports.cubicBezier = (x1, y1, x2, y2) => ({ x1, y1, x2, y2 })',
      'exports.steps = (stepsNumber, modifier) => ({ stepsNumber, modifier })',
      'exports.linear = (...points) => ({ points })',
      'exports.useSharedValue = (initial) => ({ value: initial, _isReanimatedSharedValue: true })',
      'exports.isSharedValue = (value) => value?._isReanimatedSharedValue === true',
      // What the hooks of motion/react-native call; they are loaded here, not run.
      'exports.cancelAnimation = () => undefined',
      'exports.measure = () => null',
      'exports.useAnimatedReaction = () => undefined',
      'exports.useAnimatedRef = () => ({ current: null })',
      'exports.useAnimatedScrollHandler = (handler) => handler',
      'exports.useDerivedValue = (compute) => ({ value: compute() })',
      'exports.withDelay = (delay, animation) => animation',
      'exports.withSpring = (to) => to',
      'exports.withTiming = (to) => to',
      'const transition = { duration: () => transition, easing: () => transition, delay: () => transition }',
      'exports.LinearTransition = transition',
      '',
    ].join('\n')
  )
  writeFileSync(
    join(reanimated, 'index.d.ts'),
    [
      'export function createAnimatedComponent<C>(component: C): C',
      'export const css: { keyframes(steps: object): { cssRules: object; cssText: string; length: number; name: string } }',
      'export function cubicBezier(x1: number, y1: number, x2: number, y2: number): object',
      "export function steps(stepsNumber: number, modifier?: 'jump-start' | 'start' | 'jump-end' | 'end' | 'jump-none' | 'jump-both'): object",
      'export function linear(...points: (number | [number, number] | [number, number, number])[]): object',
      'export function useSharedValue<V>(initial: V): { value: V }',
      'export function isSharedValue(value: unknown): boolean',
      'export interface SharedValue<V = unknown> { value: V; get(): V; set(value: V): void }',
      'export interface DerivedValue<V = unknown> { readonly value: V; get(): V }',
      'export interface AnimatedRef<T> { current: T | null }',
      'export interface MeasuredDimensions { x: number; y: number; width: number; height: number; pageX: number; pageY: number }',
      'export function cancelAnimation(value: SharedValue<never> | SharedValue<unknown>): void',
      'export function measure(ref: AnimatedRef<never> | AnimatedRef<unknown>): MeasuredDimensions | null',
      'export function useAnimatedReaction<P>(prepare: () => P, react: (current: P, previous: P | null) => void): void',
      'export function useAnimatedRef<T = unknown>(): AnimatedRef<T>',
      'export function useAnimatedScrollHandler(handler: (event: { contentOffset: { x: number; y: number }; contentSize: { width: number; height: number }; layoutMeasurement: { width: number; height: number } }) => void): (event: unknown) => void',
      'export function useDerivedValue<V>(compute: () => V): DerivedValue<V>',
      'export function withDelay<V>(delay: number, animation: V): V',
      'export function withSpring<V>(to: V, config?: object): V',
      'export function withTiming<V>(to: V, config?: object, callback?: (isFinished: boolean) => void): V',
      'export interface LinearTransitionBuilder { duration(ms: number): LinearTransitionBuilder; easing(easing: (t: number) => number): LinearTransitionBuilder; delay(ms: number): LinearTransitionBuilder }',
      'export const LinearTransition: LinearTransitionBuilder',
      '',
    ].join('\n')
  )
  // The stand-in for `react-native-worklets`, the other half of the animation library.
  const worklets = join(consumer, 'worklets-stub')
  mkdirSync(worklets)
  writeFileSync(
    join(worklets, 'package.json'),
    JSON.stringify({
      name: 'react-native-worklets',
      version: '0.15.0',
      main: 'index.js',
      types: 'index.d.ts',
    })
  )
  writeFileSync(
    join(worklets, 'index.js'),
    'exports.scheduleOnRN = (callback, ...args) => callback(...args)\n'
  )
  writeFileSync(
    join(worklets, 'index.d.ts'),
    'export function scheduleOnRN<A extends unknown[]>(callback: (...args: A) => void, ...args: A): void\n'
  )
  writeFileSync(
    join(consumer, 'package.json'),
    JSON.stringify(
      {
        name: 'umber-smoke-consumer',
        private: true,
        dependencies: {
          ...direct,
          react: readVersion('react', 'devDependencies', 'react'),
          'react-dom': readVersion('react', 'devDependencies', 'react-dom'),
          vue: readVersion('vue', 'devDependencies', 'vue'),
          'react-native': 'file:./react-native-stub',
          'react-native-reanimated': 'file:./reanimated-stub',
          'react-native-worklets': 'file:./worklets-stub',
          next: 'file:./next-stub',
          vite: readVersion('vite-react', 'devDependencies', 'vite'),
          eslint: readVersion('eslint-plugin', 'devDependencies', 'eslint'),
          oxlint: readVersion('eslint-plugin', 'devDependencies', 'oxlint'),
          '@types/react': readVersion('react', 'devDependencies', '@types/react'),
          '@types/node': readVersion('react', 'devDependencies', '@types/node'),
          typescript: readVersion('react', 'devDependencies', 'typescript'),
        },
        // The tarballs name each other with exact versions that npm does not hold yet: resolve
        // them to the tarballs given above.
        overrides: Object.fromEntries(Object.keys(files).map((name) => [name, `$${name}`])),
      },
      null,
      2
    )
  )
  readOutput(
    run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: consumer }),
    'npm install in the consumer'
  )
  pass('the tarballs install together with react, react-dom and vue')

  // One copy of the core on disk.
  const nested = PACKAGES.filter(({ dir }) => dir !== 'core').filter(({ name }) =>
    existsSync(
      join(consumer, 'node_modules', ...name.split('/'), 'node_modules', '@umber-style', 'core')
    )
  )
  check(nested.length === 0, 'one copy of @umber-style/core is installed')

  // 3. Node: import and require of every entry, in one script for each format.
  const createBody = (format) => `
const results = {}
const need = async (specifier, names) => {
  const mod = await load(specifier)
  const exported = Object.keys(mod).filter((key) => key !== 'default' && key !== '__esModule').sort()
  const missing = names.filter((name) => !(name in mod))
  if (missing.length) throw new Error(specifier + ' lacks ' + missing.join(', '))
  results[specifier] = exported
  return mod
}
const entries = ${JSON.stringify(ENTRIES)}
const mods = {}
for (const [specifier, names] of Object.entries(entries)) mods[specifier] = await need(specifier, names)
// The three entries of the core export exactly their lists.
for (const specifier of ['@umber-style/core', '@umber-style/core/internal', '@umber-style/core/testing']) {
  const extra = results[specifier].filter((name) => !entries[specifier].includes(name))
  if (extra.length) throw new Error(specifier + ' also exports ' + extra.join(', '))
}
// Each default export is also exported by name: the same function.
for (const [specifier, name] of Object.entries(${JSON.stringify(NAMED_DEFAULTS)})) {
  const mod = mods[specifier]
  if (typeof mod.default !== 'function' || mod[name] !== mod.default) throw new Error(specifier + ': ' + name + ' is not the default export')
}
// One engine: the bindings and the umbrella hand out the very functions of the one core.
const same = (a, b, what) => { if (a !== b) throw new Error('two copies: ' + what) }
same(mods['@umber-style/react'].at, mods['@umber-style/core'].at, 'react and core')
same(mods['umber-style/react'].styled, mods['@umber-style/react'].styled, 'umber-style/react and react')
same(mods['@umber-style/styled'].default, mods['@umber-style/react'].styled, '@umber-style/styled and react')
same(mods['umber-style/react-native'].styled, mods['@umber-style/react-native'].styled, 'umber-style/react-native')
same(mods['umber-style/vue'].styled, mods['@umber-style/vue'].styled, 'umber-style/vue')
for (const specifier of ['@umber-style/react', '@umber-style/react-native', '@umber-style/vue']) {
  same(mods[specifier + '/testing'].resetForTests, mods['@umber-style/core/testing'].resetForTests, specifier + '/testing and core/testing')
}
same(mods['umber-style/react-native/animated'].animated, mods['@umber-style/react-native/animated'].animated, 'umber-style/react-native/animated')
// The animated entry over the stand-in of the library: a shorthand with a name of keyframes, translated.
const motion = mods['@umber-style/react-native/animated'].animated.bind({ remBase: 16, readTheme: () => ({}) })
const pulse = mods['@umber-style/react-native'].keyframes({ to: { opacity: 0.4 } }, { label: 'pulse' })
const moving = { animation: pulse + ' 1.5s ease-in-out infinite' }
motion.translate(moving, 'Smoke')
if (moving.animationDuration !== 1500 || moving.animationIterationCount !== 'infinite' || moving.animationName.cssRules['100%'].opacity !== 0.4) throw new Error('the animated entry did not translate: ' + JSON.stringify(moving))
// The prop filters: one function for each platform, and no root entry.
for (const [platform, prop] of [['react', 'tabIndex'], ['vue', 'tabindex'], ['react-native', 'testID']]) {
  const isPropValid = mods['@umber-style/is-prop-valid/' + platform].default
  if (isPropValid(prop) !== true || isPropValid('variant') !== false) throw new Error('is-prop-valid/' + platform + ' answers wrong')
}
// The packages of the platforms hand out the very values of the packages they re-export, and the
// umbrella those of the packages of the platforms.
for (const [specifier, source] of Object.entries(${JSON.stringify(PLATFORM_ENTRIES)})) {
  for (const name of results[specifier]) same(mods[specifier][name], mods[source][name], specifier + ' and ' + source + ': ' + name)
  if (results[specifier].join() !== results[source].join()) throw new Error(specifier + ' exports other names than ' + source)
}
same(mods['umber-style/react'].styled, mods['react-umber'].styled, 'umber-style/react and react-umber')
same(mods['umber-style/react-hybrid'].styled, mods['react-hybrid-umber'].styled, 'umber-style/react-hybrid and react-hybrid-umber')
same(mods['umber-style/react-native'].styled, mods['react-native-umber'].styled, 'umber-style/react-native and react-native-umber')
same(mods['umber-style/vue'].styled, mods['vue-umber'].styled, 'umber-style/vue and vue-umber')
for (const { specifier, hook, source } of ${JSON.stringify(HOOK_ENTRIES)}) {
  if (results[specifier].join() !== hook) throw new Error(specifier + ' exports ' + results[specifier].join(', '))
  same(mods[specifier][hook], mods[source][hook], specifier + ' and ' + source)
}
const hasRoot = await load('@umber-style/is-prop-valid').then(() => true, () => false)
if (hasRoot) throw new Error('@umber-style/is-prop-valid has a root entry')
// The plain layer: a class name from a style, its rule in the cache, and a separate instance.
const plain = mods['@umber-style/css']
const card = plain.css({ padding: 8 })
if (!plain.cache.extract().css.includes('.' + card + '{padding:8px;}')) throw new Error('no rule for ' + card)
const createInstance = mods['@umber-style/css/create-instance'].default
if (!createInstance({ key: 'plain' }).css({ color: 'red' }).startsWith('plain-')) throw new Error('no class from create-instance')
// The plugin of right to left, as configure gives it to the default style: both directions in one class.
const rtlEngine = mods['@umber-style/core/internal'].createConfiguredEngine({ prefix: 'smoke-rtl', hasLayers: false, plugins: [mods['@umber-style/rtl'].rtl()] })
const mirrored = rtlEngine.css({ marginLeft: 4, color: 'red', marginTop: mods['@umber-style/rtl'].dir({ ltr: 1, rtl: 2 }) })
const mirroredCss = rtlEngine.cache.extract().css
for (const rule of ['.' + mirrored + '{color:red;}', '.' + mirrored + ':where(:dir(ltr)){margin-left:4px;margin-top:1px;}', '.' + mirrored + ':where(:dir(rtl)){margin-right:4px;margin-top:2px;}', '@supports not selector(:dir(ltr)){.' + mirrored + '{margin-left:4px;margin-top:1px;}}']) {
  if (!mirroredCss.includes(rule)) throw new Error('no ' + rule + ' in ' + mirroredCss)
}
// Server rendering of a styled component: a class, and its CSS.
const React = await load('react')
const { renderToStaticMarkup } = await load('react-dom/server')
const { createStyle } = mods['@umber-style/react']
const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8] }
const { styled, ThemeProvider, cache } = createStyle(theme, { prefix: 'smoke', hasServerStyleElements: false })
const Box = styled('div', { name: 'Box' })(({ theme: view }) => ({ color: view.palette.primary, padding: view.space[1] }))
const html = renderToStaticMarkup(React.createElement(ThemeProvider, { theme }, React.createElement(Box, null, 'x')))
const match = /class="[^"]*(smoke-box-root-\\w+)/.exec(html)
if (!match) throw new Error('no class in ' + html)
if (html.includes('style=')) throw new Error('an inline style in ' + html)
const { css } = cache.extract()
if (!css.includes('.' + match[1] + '{color:var(--smoke-palette-primary);')) throw new Error('no rule for ' + match[1] + ' in ' + css)
if (!css.includes('--smoke-palette-primary:#1b5fd1;')) throw new Error('no token in ' + css)
results.html = html
// The cache package and the server functions over it: a page's CSS as data-umber tags.
const umberCache = mods['@umber-style/cache'].default({ key: 'smoke' })
const page = createStyle(theme, { cache: umberCache, hasServerStyleElements: false })
const Card = page.styled('div', { name: 'Card' })({ margin: 2 })
const cardHtml = renderToStaticMarkup(React.createElement(Card, null, 'x'))
const tags = mods['@umber-style/server/create-instance'].default(umberCache).renderStylesToString(cardHtml)
const { readThemeChoices, themeCookie } = mods['@umber-style/server/cookie']
// The cookie entry in Node: the plugin does nothing with no document, and the reader reads a header.
themeCookie().takeThemeChoice('umber-theme', 'dark')
if (readThemeChoices('umber.umber-theme=dark')['umber-theme'] !== 'dark') throw new Error('readThemeChoices read no choice')
if (!/^<style data-umber="smoke-global">@layer [^<]+<\\/style><style data-umber="smoke smoke-card-root-\\w+">@layer smoke-components/.test(tags)) throw new Error('no data-umber tags in ' + tags)
${format === 'esm' ? "const { writeFileSync } = await import('node:fs')" : "const { writeFileSync } = require('node:fs')"}
writeFileSync('keys-${format}.json', JSON.stringify(results, null, 2))
`
  writeFileSync(
    join(consumer, 'check.mjs'),
    `const load = (specifier) => import(specifier)\n${createBody('esm')}`
  )
  writeFileSync(
    join(consumer, 'check.cjs'),
    `const load = async (specifier) => require(specifier)\n;(async () => {${createBody('cjs')}})().catch((error) => { console.error(error); process.exit(1) })\n`
  )
  const esm = run('node', ['check.mjs'], { cwd: consumer })
  check(
    esm.isOk,
    'ESM: every entry loads, each default also by name, one core, a styled component renders'
  )
  if (!esm.isOk) console.error(esm.out)
  const cjs = run('node', ['check.cjs'], { cwd: consumer })
  check(
    cjs.isOk,
    'CJS: every entry loads, each default also by name, one core, a styled component renders'
  )
  if (!cjs.isOk) console.error(cjs.out)
  if (esm.isOk && cjs.isOk) {
    const esmKeys = JSON.parse(readFileSync(join(consumer, 'keys-esm.json'), 'utf8'))
    const cjsKeys = JSON.parse(readFileSync(join(consumer, 'keys-cjs.json'), 'utf8'))
    for (const specifier of Object.keys(ENTRIES)) {
      check(
        JSON.stringify(esmKeys[specifier]) === JSON.stringify(cjsKeys[specifier]),
        `${specifier}: import and require give the same names (${esmKeys[specifier].length})`
      )
    }
    check(
      esmKeys.html === cjsKeys.html,
      'the server render is the same from import and from require'
    )
  }

  // 3a. The package of the Next.js registry, from CommonJS: the component, which renders its children, and
  // one copy of the core: the package and the binding resolve the same core, and a component of the binding
  // writes its styles into the registry of the package.
  // Then the placeholder of the binding, which throws when it renders and names that package.
  writeFileSync(
    join(consumer, 'next.cjs'),
    `
const path = require('node:path')
const React = require('react')
const { renderToStaticMarkup, renderToString } = require('react-dom/server')
const { StyleRegistry } = require('@umber-style/next')
if (typeof StyleRegistry !== 'function') throw new Error('no StyleRegistry')
const html = renderToStaticMarkup(React.createElement(StyleRegistry, null, React.createElement('p', null, 'x')))
if (html !== '<p>x</p>') throw new Error('StyleRegistry rendered ' + html)
const resolveCore = (from) => require.resolve('@umber-style/core', { paths: [path.dirname(require.resolve(from))] })
if (resolveCore('@umber-style/next') !== resolveCore('@umber-style/react')) throw new Error('@umber-style/next and @umber-style/react load two copies of the core')
const { styled } = require('@umber-style/react')
const Box = styled('div', { name: 'Smoke' })({ color: 'teal' })
globalThis.insertedHtml = []
renderToString(React.createElement(StyleRegistry, null, React.createElement(Box, null, 'x')))
const written = globalThis.insertedHtml.flatMap((callback) => callback() ?? [])
const css = renderToStaticMarkup(React.createElement(React.Fragment, null, ...written))
if (!css.includes('color:teal')) throw new Error('the registry of @umber-style/next did not receive the styles of a component of @umber-style/react: ' + css)
// The entry of the binding is a placeholder, which throws when it renders.
const placeholder = require('@umber-style/react/next').StyleRegistry
let thrown
try {
  renderToStaticMarkup(React.createElement(placeholder, null, 'x'))
} catch (error) {
  thrown = error.message
}
if (!thrown?.includes("import { StyleRegistry } from '@umber-style/next'")) throw new Error('the placeholder of @umber-style/react/next threw ' + thrown)
`
  )
  const nextEntry = run('node', ['next.cjs'], { cwd: consumer })
  check(
    nextEntry.isOk,
    '@umber-style/next: require gives StyleRegistry, which renders its children and takes the styles of a component of the binding, over one core; the placeholder of @umber-style/react/next throws naming @umber-style/next'
  )
  // The two builds of its cookie entry: the server components one reads the request, the other throws.
  writeFileSync(
    join(consumer, 'next-cookie.cjs'),
    `
const { readThemeChoices } = require('@umber-style/next/cookie')
const read = async () => readThemeChoices()
read().then(
  (choices) => {
    if (process.argv[2] !== 'server' || choices['umber-theme'] !== 'dark') throw new Error('read ' + JSON.stringify(choices))
  },
  (error) => {
    if (process.argv[2] === 'server' || !error.message.includes('server component')) throw error
  }
)
`
  )
  for (const [expected, flags] of [
    ['client', []],
    ['server', ['--conditions=react-server']],
  ]) {
    const result = run('node', [...flags, 'next-cookie.cjs', expected], { cwd: consumer })
    check(result.isOk, `@umber-style/next/cookie: readThemeChoices of the ${expected} build`)
    if (!result.isOk) console.error(result.out)
  }
  if (!nextEntry.isOk) console.error(nextEntry.out)
  // The server components build of `.`: it renders the client registry, with its own props when no theme
  // choice was read in the request.
  writeFileSync(
    join(consumer, 'next-server.cjs'),
    `
const path = require('node:path')
const server = require('@umber-style/next')
const client = require(path.join(path.dirname(require.resolve('@umber-style/next')), 'index.cjs'))
if (!require.resolve('@umber-style/next').endsWith('index.server.cjs')) throw new Error('react-server resolves ' + require.resolve('@umber-style/next'))
const element = server.StyleRegistry({ children: 'x' })
if (element.type !== client.StyleRegistry) throw new Error('the server build renders another registry')
if (element.props.children !== 'x' || 'choices' in element.props) throw new Error('props ' + Object.keys(element.props))
`
  )
  const nextServer = run('node', ['--conditions=react-server', 'next-server.cjs'], {
    cwd: consumer,
  })
  check(
    nextServer.isOk,
    '@umber-style/next: under react-server, require gives a StyleRegistry that renders the client one'
  )
  if (!nextServer.isOk) console.error(nextServer.out)
  const nextDevelopment = run('node', ['next.cjs'], {
    cwd: consumer,
    env: { ...process.env, NODE_ENV: 'development' },
  })
  check(nextDevelopment.isOk, 'the same in development')
  if (!nextDevelopment.isOk) console.error(nextDevelopment.out)

  // 3a2. The lint plugin, from outside the workspace, in both tools (#239): ESLint loads it as a flat-config
  // plugin (with both configs, from import and from require), and oxlint loads it through the preset, which
  // names it by its package name, as the preset of the tarball is laid out in node_modules (dist/oxlint.json: the extends of oxlint takes a path). With no rule yet,
  // both report nothing; a rule that the plugin does not have is refused by oxlint under the name umber-style,
  // which shows the plugin was loaded.
  writeFileSync(
    join(consumer, 'lint-plugin.mjs'),
    `
import { createRequire } from 'node:module'
import { ESLint } from 'eslint'
import plugin from '@umber-style/eslint-plugin'
const require = createRequire(import.meta.url)
const cjs = require('@umber-style/eslint-plugin')
if (cjs.default !== cjs.plugin || Object.keys(cjs.plugin.configs).join() !== Object.keys(plugin.configs).join()) throw new Error('the CommonJS build is another plugin')
for (const name of ['recommended', 'strict']) {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: [plugin.configs[name]] })
  const [result] = await eslint.lintText("export const a = 1\\n", { filePath: 'sample.js' })
  if (result.messages.length > 0) throw new Error(name + ' reports ' + JSON.stringify(result.messages))
}
if (plugin.meta.name !== '@umber-style/eslint-plugin') throw new Error('meta.name is ' + plugin.meta.name)
if (require.resolve('@umber-style/eslint-plugin/oxlint.json') !== require('node:path').resolve('node_modules/@umber-style/eslint-plugin/dist/oxlint.json')) throw new Error('the preset is not in dist')
`
  )
  const eslintRun = run('node', ['lint-plugin.mjs'], { cwd: consumer })
  check(
    eslintRun.isOk,
    '@umber-style/eslint-plugin: ESLint loads the packed plugin with recommended and strict and reports nothing; the CommonJS build is the same plugin; the preset is in dist'
  )
  if (!eslintRun.isOk) console.error(eslintRun.out)
  const lintFolder = join(consumer, 'oxlint-app')
  mkdirSync(lintFolder)
  writeFileSync(join(lintFolder, 'sample.js'), 'export const a = 1\n')
  const oxlintBin = join(consumer, 'node_modules', 'oxlint', 'bin', 'oxlint')
  const lintWith = (rules) => {
    writeFileSync(
      join(lintFolder, '.oxlintrc.json'),
      JSON.stringify({
        extends: ['../node_modules/@umber-style/eslint-plugin/dist/oxlint.json'],
        rules,
      })
    )
    return run('node', [oxlintBin, '--deny-warnings', 'sample.js'], { cwd: lintFolder })
  }
  const preset = lintWith({})
  check(
    preset.isOk && !preset.out.includes('umber-style('),
    '@umber-style/eslint-plugin: oxlint loads the packed plugin through its preset and reports nothing'
  )
  if (!preset.isOk) console.error(preset.out)
  const unknown = lintWith({ 'umber-style/no-such-rule': 'error' })
  check(
    !unknown.isOk && unknown.out.includes("Rule 'no-such-rule' not found in plugin 'umber-style'"),
    '@umber-style/eslint-plugin: oxlint has the plugin under umber-style: a rule it does not have is refused by name'
  )

  // 3a3. The Vite plugin of each binding, from outside the workspace: a build of a small app with the packed
  // plugin in its config writes the class of a component to the CSS file, and the code registers that class.
  for (const binding of ['react', 'vue']) {
    const plugin = `@umber-style/vite-${binding}`
    const folder = `vite-${binding}-app`
    const viteApp = join(consumer, folder)
    mkdirSync(viteApp)
    const viteFiles = {
      'index.html': '<script type="module" src="/main.js"></script>',
      'vite.config.ts': `import { defineConfig } from 'vite'
import { umber } from '${plugin}'
export default defineConfig({ plugins: [umber()] })
`,
      'setup.js': `import { configure } from '@umber-style/${binding}'
import { compiled } from '${plugin}/runtime'
configure({ prefix: 'smoke', plugins: [compiled()] })
`,
      'box.js': `import { styled } from '@umber-style/${binding}'
export const Box = styled('div', { name: 'Box' })({ color: 'teal' })
`,
      'main.js': `import './setup.js'
import { Box } from './box.js'
document.title = String(Box)
`,
    }
    for (const [name, text] of Object.entries(viteFiles)) writeFileSync(join(viteApp, name), text)
    const viteBuild = run('npx', ['--no-install', 'vite', 'build', folder], { cwd: consumer })
    const viteAssets = join(viteApp, 'dist', 'assets')
    const readAssets = (extension) =>
      viteBuild.isOk
        ? readdirSync(viteAssets)
            .filter((file) => file.endsWith(extension))
            .map((file) => readFileSync(join(viteAssets, file), 'utf8'))
            .join('')
        : ''
    const [compiledClass] = /smoke-box-root-\w+/.exec(readAssets('.css')) ?? []
    check(
      compiledClass !== undefined && readAssets('.js').includes(compiledClass),
      `${plugin}: vite build with the packed plugin writes the class of a component to CSS and registers it`
    )
    if (!viteBuild.isOk) console.error(viteBuild.out)
    // The declarations of Vite name optional packages, so they are not checked themselves.
    const viteConfigTypes = run(
      'npx',
      [
        '--no-install',
        'tsc',
        ...['--noEmit', '--strict', '--skipLibCheck', '--ignoreConfig'],
        ...['--module', 'nodenext', '--types', 'node', `${folder}/vite.config.ts`],
      ],
      { cwd: consumer }
    )
    check(viteConfigTypes.isOk, `${plugin}: TypeScript compiles a Vite config with it`)
    if (!viteConfigTypes.isOk) console.error(viteConfigTypes.out)
  }

  // 3a4. The build of a Next.js app with the packed package, in a folder of its own with the real `next`:
  // Turbopack runs the built loader, and `withUmber` imports the built step that compiles the app.
  const nextApp = join(realpathSync.native(work), 'next-app')
  mkdirSync(join(nextApp, 'app'), { recursive: true })
  const nextPackages = ['core', 'cache', 'is-prop-valid', 'react', 'turbopack-next'].map(
    (dir) => PACKAGES.find((entry) => entry.dir === dir).name
  )
  const nextFiles = {
    'package.json': JSON.stringify({
      name: 'umber-smoke-next',
      private: true,
      dependencies: {
        ...Object.fromEntries(
          nextPackages.map((name) => [name, `file:../tarballs/${files[name]}`])
        ),
        next: readVersion('turbopack-next', 'devDependencies', 'next'),
        react: readVersion('react', 'devDependencies', 'react'),
        'react-dom': readVersion('react', 'devDependencies', 'react-dom'),
        // The optional peer of `withUmber`.
        vite: readVersion('turbopack-next', 'devDependencies', 'vite'),
      },
      overrides: Object.fromEntries(nextPackages.map((name) => [name, `$${name}`])),
    }),
    'next.config.mjs': `import { withUmber } from '@umber-style/turbopack-next'
export default withUmber({ turbopack: { root: import.meta.dirname } })
`,
    'app/setup.js': `import { configure } from '@umber-style/react'
import { compiled } from '@umber-style/turbopack-next/runtime'
configure({ prefix: 'smoke', plugins: [compiled()] })
`,
    'app/box.js': `import './setup.js'
import { styled } from '@umber-style/react'
export const Box = styled('div', { name: 'Box' })({ color: 'teal' })
`,
    // JSX is in `.jsx` files: the step before the build does not read it in a `.js` file.
    'app/layout.jsx': `export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
`,
    'app/page.jsx': `import { Box } from './box.js'
export default function Page() {
  return <Box>x</Box>
}
`,
    // The CommonJS build of the package compiles the app, and the loader of each build gives the compiled
    // code of a module.
    'compile.cjs': `const assert = require('node:assert/strict')
const { readdirSync, readFileSync } = require('node:fs')
const path = require('node:path')
const { withUmber } = require('@umber-style/turbopack-next')
const check = async () => {
  const config = await withUmber({})('phase-production-build', { defaultConfig: {} })
  assert.ok(config.turbopack.rules['*.js'])
  const out = path.resolve('.umber')
  assert.ok(readdirSync(out).some((file) => file.startsWith('box.js-') && file.endsWith('.css')))
  const context = { resourcePath: path.resolve('app/box.js'), getOptions: () => ({ out, version: '1' }) }
  const source = readFileSync('app/box.js', 'utf8')
  const { default: esm } = await import('@umber-style/turbopack-next/loader')
  const cjs = require('@umber-style/turbopack-next/loader')
  for (const loader of [cjs.default ?? cjs, esm]) {
    const compiled = loader.call(context, source)
    assert.ok(compiled.includes('.css'), compiled)
  }
}
check().catch((error) => {
  console.error(error)
  process.exit(1)
})
`,
  }
  for (const [name, text] of Object.entries(nextFiles)) writeFileSync(join(nextApp, name), text)
  readOutput(
    run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: nextApp }),
    'npm install in the Next.js app'
  )
  const nextBuild = run('node', ['node_modules/next/dist/bin/next', 'build'], {
    cwd: nextApp,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  })
  let nextCss = ''
  let nextHtml = ''
  if (nextBuild.isOk) {
    const assets = join(nextApp, '.next', 'static')
    nextCss = readdirSync(assets, { recursive: true })
      .filter((file) => file.endsWith('.css'))
      .map((file) => readFileSync(join(assets, file), 'utf8'))
      .join('')
    nextHtml = readFileSync(join(nextApp, '.next', 'server', 'app', 'index.html'), 'utf8')
  }
  const [nextClass] = /smoke-box-root-\w+/.exec(nextCss) ?? []
  check(
    nextClass !== undefined &&
      nextHtml.includes(`class="${nextClass}"`) &&
      !nextHtml.includes(`.${nextClass}{`),
    '@umber-style/turbopack-next: next build with the packed package writes the class of a component to a CSS file and leaves its rule out of the HTML'
  )
  if (!nextBuild.isOk) console.error(nextBuild.out)
  const nextCompile = run('node', ['compile.cjs'], { cwd: nextApp })
  check(
    nextCompile.isOk,
    '@umber-style/turbopack-next: the CommonJS build compiles the app, and the loader of each build gives the compiled code'
  )
  if (!nextCompile.isOk) console.error(nextCompile.out)

  // 3a5. The build of a Nuxt app with the packed module, in a folder of its own with the real `nuxt`: the module
  // gives Nuxt the files of its `runtime` folder, which the build of the app bundles.
  const nuxtApp = join(realpathSync.native(work), 'nuxt-app')
  mkdirSync(join(nuxtApp, 'app'), { recursive: true })
  const nuxtPackages = ['core', 'cache', 'server', 'vue', 'nuxt'].map(
    (dir) => PACKAGES.find((entry) => entry.dir === dir).name
  )
  const tarballOf = (name) => `file:../tarballs/${files[name]}`
  const writeNuxt = (name, text) => writeFileSync(join(nuxtApp, name), text)
  const nuxtManifest = {
    name: 'umber-smoke-nuxt',
    private: true,
    type: 'module',
    dependencies: {
      ...Object.fromEntries(nuxtPackages.map((name) => [name, tarballOf(name)])),
      nuxt: readVersion('nuxt', 'devDependencies', 'nuxt'),
      vue: readVersion('vue', 'devDependencies', 'vue'),
      typescript: readVersion('nuxt', 'devDependencies', 'typescript'),
    },
    overrides: Object.fromEntries(nuxtPackages.map((name) => [name, `$${name}`])),
  }
  writeNuxt('package.json', JSON.stringify(nuxtManifest))
  writeNuxt(
    'nuxt.config.ts',
    `export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  telemetry: false,
  modules: ['@umber-style/nuxt'],
  umber: {
    setup: '~/umber.ts',
    themeScript: { names: ['light', 'dark'], defaultTheme: 'light' },
    compile: process.env.UMBER_COMPILE !== undefined,
  },
})
`
  )
  const writeSetup = (imports, plugins) =>
    writeNuxt(
      'app/umber.ts',
      `${imports}import { themeCookie } from '@umber-style/server/cookie'
import { configure } from '@umber-style/vue'
configure({ prefix: 'smoke', plugins: [themeCookie()${plugins}] })
`
    )
  writeSetup('', '')
  writeNuxt(
    'app/box.ts',
    `import { styled } from '@umber-style/vue'
export const Box = styled('div', { name: 'Box' })({ color: 'teal' })
`
  )
  writeNuxt(
    'app/app.vue',
    `<script setup lang="ts">
import { ThemeProvider } from '@umber-style/vue'
import { Box } from './box'
const themes = { light: {}, dark: {} }
const choices = useThemeChoices()
</script>

<template>
  <ThemeProvider :themes="themes" default-theme="light" :choices="choices">
    <Box>x</Box>
  </ThemeProvider>
</template>
`
  )
  // Starts the built server, prints one page of it, and stops that server.
  writeNuxt(
    'render.mjs',
    `import { spawn } from 'node:child_process'
const port = 4190 + Math.floor(Math.random() * 500)
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, PORT: String(port) },
  stdio: 'ignore',
})
let html = ''
for (let attempt = 0; attempt < 100 && !html; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 200))
  html = await fetch('http://localhost:' + port + '/').then((response) => response.text(), () => '')
}
server.kill()
process.stdout.write(html)
`
  )
  const installNuxt = () =>
    readOutput(
      run('npm', ['install', '--no-audit', '--no-fund'], { cwd: nuxtApp }),
      'npm install in the Nuxt app'
    )
  const runNuxt = (command, env) =>
    run('node', ['node_modules/nuxt/bin/nuxt.mjs', command], {
      cwd: nuxtApp,
      env: { ...process.env, NUXT_TELEMETRY_DISABLED: '1', ...env },
    })
  const renderNuxt = () =>
    readOutput(run('node', ['render.mjs'], { cwd: nuxtApp }), 'the Nuxt server')
  const readClass = (text) => /smoke-box-root-\w+/.exec(text)?.[0]
  installNuxt()
  const plainBuild = runNuxt('build', {})
  const plainHtml = plainBuild.isOk ? renderNuxt() : ''
  check(
    !existsSync(join(nuxtApp, 'node_modules', '@umber-style', 'vite-vue')) &&
      plainHtml.includes(`.${readClass(plainHtml)}{color:teal;}`) &&
      plainHtml.includes('data-theme="light"') &&
      plainHtml.includes('localStorage'),
    '@umber-style/nuxt: with no vite-vue, nuxt build passes with compile off, and the server sends a styled page with the theme script'
  )
  if (!plainBuild.isOk) console.error(plainBuild.out)
  const refused = runNuxt('build', { UMBER_COMPILE: '1' })
  check(
    !refused.isOk && refused.out.includes('needs the packages @umber-style/vite-vue and vite'),
    '@umber-style/nuxt: compile without @umber-style/vite-vue stops the build and says what to add'
  )
  const compileName = '@umber-style/vite-vue'
  nuxtManifest.dependencies[compileName] = tarballOf(compileName)
  nuxtManifest.dependencies.vite = readVersion('nuxt', 'devDependencies', 'vite')
  nuxtManifest.overrides[compileName] = `$${compileName}`
  writeNuxt('package.json', JSON.stringify(nuxtManifest))
  installNuxt()
  writeSetup("import { compiled } from '@umber-style/vite-vue/runtime'\n", ', compiled()')
  const compiledBuild = runNuxt('build', { UMBER_COMPILE: '1' })
  let compiledHtml = ''
  let compiledCss = ''
  if (compiledBuild.isOk) {
    compiledHtml = renderNuxt()
    const assets = join(nuxtApp, '.output', 'public', '_nuxt')
    compiledCss = readdirSync(assets)
      .filter((file) => file.endsWith('.css'))
      .map((file) => readFileSync(join(assets, file), 'utf8'))
      .join('')
  }
  const compiledClass = readClass(compiledCss)
  check(
    compiledClass !== undefined &&
      compiledHtml.includes(`class="${compiledClass}`) &&
      !compiledHtml.includes(`.${compiledClass}{`),
    '@umber-style/nuxt: with compile, the class of a component is in a CSS file and its rule is not in the HTML'
  )
  if (!compiledBuild.isOk) console.error(compiledBuild.out)
  // The types of the key `umber`, which Nuxt generates from the declarations of the module.
  readOutput(runNuxt('prepare', {}), 'nuxt prepare')
  writeNuxt(
    'types.ts',
    `import type { NuxtConfig } from 'nuxt/config'
const good: NuxtConfig['umber'] = { setup: '~/umber.ts', compile: { packages: [] } }
// @ts-expect-error setup is a path
const bad: NuxtConfig['umber'] = { setup: 1 }
export { good, bad }
`
  )
  writeNuxt(
    'tsconfig.types.json',
    JSON.stringify({
      compilerOptions: {
        module: 'ESNext',
        moduleResolution: 'bundler',
        target: 'ES2022',
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        types: [],
      },
      files: ['.nuxt/types/modules.d.ts', 'types.ts'],
    })
  )
  const nuxtTypes = run('node', ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.types.json'], {
    cwd: nuxtApp,
  })
  check(
    nuxtTypes.isOk,
    '@umber-style/nuxt: the key umber of the config has the types of the options'
  )
  if (!nuxtTypes.isOk) console.error(nuxtTypes.out)

  // 3b. The CommonJS build of a library that is `"type": "module"` and imports an entry of ours:
  // its bundler compiles the import as Node's interop does, `__toESM(require(id), 1)`, where the
  // default is the whole `module.exports`, whatever `__esModule` says. Our CommonJS files export
  // `{ __esModule: true, default: fn }`, so such a library gets the object as the default, and gets
  // the function only by name.
  writeFileSync(
    join(consumer, 'interop.cjs'),
    `
const [, , specifier, name] = process.argv
// What the helper of a bundler gives in Node mode: the default is \`module.exports\` itself, and
// every other export is read through by name.
const toEsm = (exported) => {
  const target = { default: exported }
  for (const key of Object.keys(exported)) {
    if (key !== 'default') Object.defineProperty(target, key, { enumerable: true, get: () => exported[key] })
  }
  return target
}
const load = (id) => toEsm(require(id))
const mod = load(specifier)
if (typeof mod.default === 'function') {
  throw new Error(specifier + ': through the Node interop the default is a function: its CommonJS file no longer exports { __esModule, default }. That changes what every existing require() of it gets; if it is meant, say so in the release notes and change this check.')
}
const value = mod[name]
if (typeof value !== 'function') throw new Error(specifier + ': no function named ' + name)
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const calls = {
  '@umber-style/nuxt': (umberModule) => typeof umberModule.getMeta === 'function',
  '@umber-style/styled': (styled) => /class="[^"]+"/.test(renderToStaticMarkup(React.createElement(styled.div({ padding: 4 }), null, 'x'))),
  '@umber-style/cache': (createCache) => createCache({ key: 'interop' }).key === 'interop',
  '@umber-style/server/create-instance': (createInstance) => {
    const cache = load('@umber-style/cache').createCache({ key: 'interop' })
    return createInstance(cache).renderStylesToString('<p></p>').endsWith('<p></p>')
  },
  '@umber-style/css/create-instance': (createInstance) => createInstance({ key: 'interop' }).css({ color: 'red' }).startsWith('interop-'),
  '@umber-style/is-prop-valid/react': (isPropValid) => isPropValid('tabIndex') && !isPropValid('variant'),
  '@umber-style/is-prop-valid/vue': (isPropValid) => isPropValid('tabindex') && !isPropValid('variant'),
  '@umber-style/is-prop-valid/react-native': (isPropValid) => isPropValid('testID') && !isPropValid('variant'),
  'react-umber/is-prop-valid': (isPropValid) => isPropValid('tabIndex') && !isPropValid('variant'),
  'vue-umber/is-prop-valid': (isPropValid) => isPropValid('tabindex') && !isPropValid('variant'),
  'react-native-umber/is-prop-valid': (isPropValid) => isPropValid('testID') && !isPropValid('variant'),
  'react-hybrid-umber/is-prop-valid': (isPropValid) => isPropValid('tabIndex') && !isPropValid('variant'),
  'umber-style/react/is-prop-valid': (isPropValid) => isPropValid('tabIndex') && !isPropValid('variant'),
  'umber-style/vue/is-prop-valid': (isPropValid) => isPropValid('tabindex') && !isPropValid('variant'),
  'umber-style/react-native/is-prop-valid': (isPropValid) => isPropValid('testID') && !isPropValid('variant'),
  'umber-style/react-hybrid/is-prop-valid': (isPropValid) => isPropValid('tabIndex') && !isPropValid('variant'),
}
if (!calls[specifier](value)) throw new Error(specifier + ': ' + name + ' answers wrong')
`
  )
  for (const [specifier, name] of Object.entries(NAMED_DEFAULTS)) {
    const result = run('node', ['interop.cjs', specifier, name], { cwd: consumer })
    check(
      result.isOk,
      `${specifier}: a CommonJS build that loads it through the Node interop gets the function by name (${name}), not as the default`
    )
    if (!result.isOk) console.error(result.out)
  }

  // 4. The export conditions.
  writeFileSync(
    join(consumer, 'conditions.mjs'),
    `
const [, , expected] = process.argv
const names = async (specifier) => Object.keys(await import(specifier))
const react = await names('@umber-style/react')
const web = await names('umber-style/react')
const shared = await names('umber-style/react-hybrid')
const platform = await names('react-umber')
const hybridPackage = await names('react-hybrid-umber')
const hybridBinding = await names('@umber-style/react-hybrid')
const styledDefault = (await import('@umber-style/styled')).default
if (styledDefault !== (await import('@umber-style/react')).styled) throw new Error('@umber-style/styled is not the styled of @umber-style/react')
if (expected === 'server') {
  for (const keys of [react, web, shared, platform, hybridPackage, hybridBinding]) {
    if (!keys.includes('readTheme') || !keys.includes('useTheme') || keys.includes('ThemeContext')) throw new Error('not the server build: ' + keys)
    // The client references: loaded here with no bundler, with the server build of React.
    for (const name of ['useMediaQuery', 'useSwitchTheme', 'useSelectTheme', 'CacheProvider', 'ThemeScope', 'useThemeClass']) {
      if (!keys.includes(name)) throw new Error('the server build lacks the client reference ' + name + ': ' + keys)
    }
  }
} else if (expected === 'native') {
  const binding = await import('@umber-style/react')
  const native = await import('@umber-style/react-native')
  const hybrid = await import('umber-style/react-hybrid')
  const umbrella = await import('umber-style/react')
  if (hybrid.styled !== native.styled || binding.styled === native.styled) throw new Error('not the React Native binding')
  if (umbrella.styled !== binding.styled) throw new Error('umber-style/react is not the web binding under react-native')
  if ((await import('react-hybrid-umber')).styled !== native.styled) throw new Error('react-hybrid-umber is not the React Native binding')
  if ((await import('@umber-style/react-hybrid')).styled !== native.styled) throw new Error('@umber-style/react-hybrid is not the React Native binding')
  const filter = (await import('react-hybrid-umber/is-prop-valid')).default
  if (filter !== (await import('@umber-style/is-prop-valid/react-native')).default) throw new Error('react-hybrid-umber/is-prop-valid is not the filter of React Native')
  if ((await import('umber-style/react-hybrid/is-prop-valid')).default !== filter) throw new Error('umber-style/react-hybrid/is-prop-valid is not the filter of React Native')
} else if (react.includes('readTheme') || !react.includes('useTheme') || !web.includes('useTheme') || !shared.includes('useTheme')) {
  throw new Error('not the client build: ' + react)
}
// The entry of the motion hooks for web and mobile: the one of React Native under the condition, the one of the web otherwise.
// (Its hooks are client code, which the server build of React cannot load: not under react-server.)
if (expected !== 'server') {
  const hybridToggle = (await import('@umber-style/motion/react-hybrid')).useToggle
  const platformToggle = (await import(expected === 'native' ? '@umber-style/motion/react-native' : '@umber-style/motion/react')).useToggle
  if (hybridToggle !== platformToggle) throw new Error('@umber-style/motion/react-hybrid is not the entry of the platform for ' + expected)
}
`
  )
  const cjsConditions = `
const keys = (specifier) => Object.keys(require(specifier))
const expected = process.argv[2]
const react = keys('@umber-style/react')
const web = keys('umber-style/react')
const shared = keys('umber-style/react-hybrid')
const platform = keys('react-umber')
const hybridPackage = keys('react-hybrid-umber')
const hybridBinding = keys('@umber-style/react-hybrid')
if (require('@umber-style/styled').default !== require('@umber-style/react').styled) throw new Error('@umber-style/styled is not the styled of @umber-style/react')
if (expected === 'server') {
  for (const names of [react, web, shared, platform, hybridPackage, hybridBinding]) {
    if (!names.includes('readTheme') || !names.includes('useTheme') || names.includes('ThemeContext')) throw new Error('not the server build: ' + names)
    for (const name of ['useMediaQuery', 'useSwitchTheme', 'useSelectTheme', 'CacheProvider', 'ThemeScope', 'useThemeClass']) {
      if (!names.includes(name)) throw new Error('the server build lacks the client reference ' + name + ': ' + names)
    }
  }
} else if (expected === 'native') {
  if (require('umber-style/react-hybrid').styled !== require('@umber-style/react-native').styled) throw new Error('not the React Native binding')
  if (require('umber-style/react').styled !== require('@umber-style/react').styled) throw new Error('umber-style/react is not the web binding under react-native')
  if (require('react-hybrid-umber').styled !== require('@umber-style/react-native').styled) throw new Error('react-hybrid-umber is not the React Native binding')
  if (require('@umber-style/react-hybrid').styled !== require('@umber-style/react-native').styled) throw new Error('@umber-style/react-hybrid is not the React Native binding')
  if (require('react-hybrid-umber/is-prop-valid').default !== require('@umber-style/is-prop-valid/react-native').default) throw new Error('react-hybrid-umber/is-prop-valid is not the filter of React Native')
  if (require('umber-style/react-hybrid/is-prop-valid').default !== require('@umber-style/is-prop-valid/react-native').default) throw new Error('umber-style/react-hybrid/is-prop-valid is not the filter of React Native')
} else if (react.includes('readTheme') || !react.includes('useTheme')) {
  throw new Error('not the client build: ' + react)
}
if (expected !== 'server') {
  const hybridToggle = require('@umber-style/motion/react-hybrid').useToggle
  const platformToggle = require(expected === 'native' ? '@umber-style/motion/react-native' : '@umber-style/motion/react').useToggle
  if (hybridToggle !== platformToggle) throw new Error('@umber-style/motion/react-hybrid is not the entry of the platform for ' + expected)
}
`
  writeFileSync(join(consumer, 'conditions.cjs'), cjsConditions)
  // The root entry of motion under `react-server` gives an enter value the component that a server
  // renders; no other build has it in its graph (#394).
  writeFileSync(
    join(consumer, 'starter.cjs'),
    `
const { animation, on } = require(process.argv[3])
const { handler } = on('enter', animation({ keyframes: 'x', duration: 1 })).animationTrigger
if ((handler.browserEffect !== undefined) !== (process.argv[2] === 'server')) throw new Error('browserEffect: ' + handler.browserEffect)
`
  )
  for (const [expected, flags] of [
    ['client', []],
    ['server', ['--conditions=react-server']],
  ]) {
    for (const entry of ['@umber-style/motion', 'react-umber/motion', 'umber-style/react/motion']) {
      const result = run('node', [...flags, 'starter.cjs', expected, entry], { cwd: consumer })
      check(result.isOk, `${entry}: the ${expected} build and its enter starter`)
      if (!result.isOk) console.error(result.out)
    }
  }
  for (const [expected, flags, what] of [
    ['client', [], 'no condition: the client build'],
    ['server', ['--conditions=react-server'], 'react-server: the server build'],
    [
      'native',
      ['--conditions=react-native'],
      'react-native: umber-style/react-hybrid is the React Native binding, umber-style/react stays the web binding',
    ],
  ]) {
    for (const [file, label] of [
      ['conditions.mjs', 'import'],
      ['conditions.cjs', 'require'],
    ]) {
      const result = run('node', [...flags, file, expected], { cwd: consumer })
      check(result.isOk, `${label}, ${what}`)
      if (!result.isOk) console.error(result.out)
    }
  }

  // 5. TypeScript: every entry, bundler and node16 resolution, no skipLibCheck.
  const typed = `
import { createEngine } from '@umber-style/core'
import type { Theme } from '@umber-style/core'
import { callCheckedStyle, createCssEntry, createThemeGuard } from '@umber-style/core/internal'
import type { LiveRule, ThemeGuard } from '@umber-style/core/internal'
// @ts-expect-error the helpers of the bindings are not in the main entry
import { createCssEntry as mainCssEntry } from '@umber-style/core'
// @ts-expect-error nor are their types
import type { LiveRule as MainLiveRule } from '@umber-style/core'
import { css, cx } from '@umber-style/css'
import createCssInstance from '@umber-style/css/create-instance'
import { configure, createStyle, Direction } from '@umber-style/react'
import type { CSSObject, Keyframes, SerializedStyles } from '@umber-style/react'
import styled from '@umber-style/styled'
import type { FilteringStyledOptions, StyledOptions } from '@umber-style/styled'
import { createStyle as createNative, Direction as NativeDirection } from '@umber-style/react-native'
import { createStyle as createVue, Direction as VueDirection } from '@umber-style/vue'
import type { DirectionProps as VueDirectionProps } from '@umber-style/vue'
import type { DirectionProps as UmbrellaVueDirectionProps } from 'umber-style/vue'
import createCache from '@umber-style/cache'
import type { UmberCache } from '@umber-style/cache'
import createInstance from '@umber-style/server/create-instance'
import { readThemeChoices, themeCookie } from '@umber-style/server/cookie'
import { dir, rtl } from '@umber-style/rtl'
import type { CachePlugin, RtlOptions } from '@umber-style/rtl'
import { compiled } from '@umber-style/vite-react/runtime'
import { compiled as compiledVue } from '@umber-style/vite-vue/runtime'
import { withUmber } from '@umber-style/turbopack-next'
import { compiled as compiledNext } from '@umber-style/turbopack-next/runtime'
import isPropValid from '@umber-style/is-prop-valid/react'
import isVuePropValid from '@umber-style/is-prop-valid/vue'
import isNativePropValid from '@umber-style/is-prop-valid/react-native'
import { createStyle as createShared, useStyleValue as useSharedValue } from 'umber-style/react-hybrid'
import { createStyle as createUmbrellaWeb, useStyleValue } from 'umber-style/react'
import { createStyle as createUmbrellaNative } from 'umber-style/react-native'
import { createStyle as createUmbrellaVue } from 'umber-style/vue'
import { animated } from '@umber-style/react-native/animated'
import { animated as umbrellaAnimated } from 'umber-style/react-native/animated'
import type { ComponentProps, CSSProperties } from 'react'
import { createStyle as createReactUmber } from 'react-umber'
import { transition as platformTransition } from 'react-umber/motion'
import { useToggle as platformToggle } from 'react-umber/motion/hooks/useToggle'
import { rtl as platformRtl } from 'react-umber/rtl'
import platformFilter from 'react-umber/is-prop-valid'
import { resetForTests as platformReset } from 'react-umber/testing'
import { createStyle as createVueUmber } from 'vue-umber'
import { useToggle as vueToggle } from 'vue-umber/motion/hooks/useToggle'
import vueFilter from 'vue-umber/is-prop-valid'
import { createStyle as createNativeUmber } from 'react-native-umber'
import { animated as platformAnimated } from 'react-native-umber/animated'
import { useToggle as nativeToggle } from 'react-native-umber/motion/hooks/useToggle'
import { useLayoutTransition as nativeLayout } from 'react-native-umber/motion/hooks/useLayoutTransition'
import nativeFilter from 'react-native-umber/is-prop-valid'
import { createStyle as createHybridUmber } from 'react-hybrid-umber'
import { useToggle as hybridToggle } from 'react-hybrid-umber/motion/hooks/useToggle'
import { useLayoutTransition as hybridLayout } from 'react-hybrid-umber/motion/hooks/useLayoutTransition'
import hybridFilter from 'react-hybrid-umber/is-prop-valid'

import * as grouped0 from 'umber-style/react/motion'
import * as grouped1 from 'umber-style/react/motion/hooks'
import * as grouped2 from 'umber-style/react/rtl'
import * as grouped3 from 'umber-style/react/is-prop-valid'
import * as grouped4 from 'umber-style/react/testing'
import * as grouped5 from 'umber-style/vue/motion'
import * as grouped6 from 'umber-style/vue/motion/hooks'
import * as grouped7 from 'umber-style/vue/rtl'
import * as grouped8 from 'umber-style/vue/is-prop-valid'
import * as grouped9 from 'umber-style/vue/testing'
import * as grouped10 from 'umber-style/react-native/motion'
import * as grouped11 from 'umber-style/react-native/motion/hooks'
import * as grouped12 from 'umber-style/react-native/motion/hooks/useLayoutTransition'
import * as grouped13 from 'umber-style/react-native/rtl'
import * as grouped14 from 'umber-style/react-native/is-prop-valid'
import * as grouped15 from 'umber-style/react-native/testing'
import * as grouped16 from 'umber-style/react-hybrid/motion'
import * as grouped17 from 'umber-style/react-hybrid/motion/hooks'
import * as grouped18 from 'umber-style/react-hybrid/motion/hooks/useLayoutTransition'
import * as grouped19 from 'umber-style/react-hybrid/rtl'
import * as grouped20 from 'umber-style/react-hybrid/is-prop-valid'
import * as grouped21 from 'umber-style/react-hybrid/testing'

export const groupedEntries: unknown[] = [grouped0, grouped1, grouped2, grouped3, grouped4, grouped5, grouped6, grouped7, grouped8, grouped9, grouped10, grouped11, grouped12, grouped13, grouped14, grouped15, grouped16, grouped17, grouped18, grouped19, grouped20, grouped21]
export const platformEntries: unknown[] = [
  createReactUmber, platformTransition, platformToggle, platformRtl, platformFilter, platformReset,
  createVueUmber, vueToggle, vueFilter, createNativeUmber, platformAnimated, nativeToggle, nativeLayout, nativeFilter,
  createHybridUmber, hybridToggle, hybridLayout, hybridFilter,
]

const theme = { palette: { primary: '#1b5fd1', onPrimary: '#ffffff' }, space: [0, 4, 8] }

export const engine = createEngine(theme)
export const guard: ThemeGuard = createThemeGuard('smoke')
export const checked: unknown = callCheckedStyle
export const cssEntry: unknown = [createCssEntry, mainCssEntry]
export const liveRules: [LiveRule?, MainLiveRule?] = []
export const umberCache: UmberCache = createCache({ key: 'smoke' })
const rtlOptions: RtlOptions = { urls: true }
const plugin: CachePlugin = rtl(rtlOptions)
export const configureCompiled = () => configure({ prefix: 'smoke-vite', plugins: [compiled()] })
export const vueCompiled: CachePlugin = compiledVue()
export const nextCompiled: CachePlugin = compiledNext()
export const nextConfig = withUmber({})
export const configureRtl = () => configure({ prefix: 'smoke-rtl', plugins: [plugin] })
export const RtlBox = styled.div({ marginTop: dir({ ltr: 2, rtl: 4 }), float: dir({ rtl: 'left' }) })
export const Nested = () => Direction({ dir: 'ltr', children: null })
export const VueNested = VueDirection
export const vueDirection: VueDirectionProps = { dir: 'rtl' }
export const umbrellaVueDirection: UmbrellaVueDirectionProps = vueDirection
export const NativeNested = () => NativeDirection({ dir: 'rtl', children: null })
// @ts-expect-error plugins are set only through configure
export const noCachePlugins = createCache({ key: 'smoke-x', plugins: [plugin] })
export const tags: string = createInstance(umberCache).constructStyleTagsFromChunks(
  createInstance(umberCache).extractCriticalToChunks('<p></p>')
)
export const cookiePlugin: CachePlugin = themeCookie()
export const choices: Record<string, string> = { ...readThemeChoices(undefined) }
export const base: Theme | undefined = undefined
export const plainClass: string = cx(css({ padding: 4 }), false, { open: true })
export const ownClass: string = createCssInstance({ key: 'typed' }).css\`color: red;\`
export const propFilters: ((prop: string) => boolean)[] = [isPropValid, isVuePropValid, isNativePropValid]

const web = createStyle(theme, { prefix: 'smoke' })
export const Box = web.styled('div', { name: 'Box' })(({ theme: view }) => {
  const primary: string = view.palette.primary
  // @ts-expect-error the theme has no palette.missing
  const missing = view.palette.missing
  return { color: primary, padding: view.space[1], opacity: missing ? 1 : 0.5 }
})
export const color: string = web.useTheme().palette.primary
const styledOptions: StyledOptions = { name: 'Card', target: 'card' }
export const Card = styled('section', styledOptions)({ padding: 4 })
export const Label = styled.span<{ tone?: string }>(({ tone }) => ({ color: tone }))
const cardStyle: CSSObject = { padding: 4, '&:hover': { opacity: 0.8 } }
export const card: SerializedStyles = web.css(cardStyle)
export const fade: Keyframes = web.keyframes\`from { opacity: 0; }\`
export const Title = web.styled('h1')<{ tone: string }>\`
  color: \${({ tone }) => tone};
\`
const linkOptions = {
  shouldForwardProp: (prop: string): prop is 'href' => prop === 'href',
} satisfies FilteringStyledOptions<{ href?: string }, 'href'>
export const Link = styled('a', linkOptions)({ color: 'red' })
// The default style types: a value widened to string, and React's CSSProperties in the style prop.
const widened = { display: 'grid', alignItems: 'start' }
export const Widened = styled('div')(widened)
const inline: CSSProperties = { marginTop: 4 }
export const inlineStyle: ComponentProps<typeof Card>['style'] = inline

const native = createNative(theme)
export const nativeColor: string = native.useTheme().palette.primary
export const nativeSheet = native.StyleSheet.create({ box: { padding: 4 } })

const vue = createVue(theme)
export const vueColor: string = vue.useTheme().value.palette.primary

const shared = createShared(theme)
export const sharedColor: string = shared.useTheme().palette.primary
export const SharedBox = shared.styled('div')(({ theme: view }) => ({ padding: view.space[1] }))
export const umbrellaNative = createUmbrellaNative(theme).useTheme().palette.primary
export const umbrellaVue = createUmbrellaVue(theme).useTheme().value.palette.primary
export const animatedNative = createNative(theme, { animated }).useTheme().palette.primary
export const animatedUmbrella = createUmbrellaNative(theme, { animated: umbrellaAnimated })
// umber-style/react has the web types: a nested selector and display: grid at the top level, useStyleValue.
export const webBox = createUmbrellaWeb(theme).styled('div')({ '&:hover': { opacity: 0.8 }, display: 'grid' })
export const webValue: unknown = useStyleValue
// umber-style/react-hybrid has the shared types: both are errors there.
// @ts-expect-error display: grid is web only
export const hybridGrid = shared.styled('div')({ display: 'grid' })
// @ts-expect-error a nested selector at the top level is web only
export const hybridSelector = shared.styled('div')({ '&:hover': { opacity: 0.8 } })
export const sharedWithMotion = createShared(theme, { animated: undefined }).useTheme().palette.primary
// umber-style/react-hybrid has useStyleValue in the common form only: a number or a percentage, with get().
export const sharedPercent: string = useSharedValue('10%')[0].get()
export const sharedNumber: number = useSharedValue(10)[0].get()
export const sharedStyle = shared.styled('div')({ opacity: useSharedValue(1)[0] })
// @ts-expect-error the shared form has no unit
export const sharedUnit = useSharedValue(10, '%')
`
  const server = `
import * as web from '@umber-style/react'
import styled from '@umber-style/styled'
import { createStyle } from 'umber-style/react-hybrid'
import * as hybrid from 'umber-style/react-hybrid'
import * as umbrella from 'umber-style/react'

const theme = { palette: { primary: '#1b5fd1' } }
export const read: () => object = web.readTheme
export const base: () => object = web.useTheme
// @ts-expect-error the server build has no context
export const context = web.ThemeContext
export const shared: { palette: { primary: string } } = createStyle(theme).useTheme()
export const sharedRead: { palette: { primary: string } } = createStyle(theme).readTheme()
// umber-style/react is the server build too: its declarations are those of the binding.
export const umbrellaRead: () => object = umbrella.readTheme
// @ts-expect-error the server build has no context
export const umbrellaContext = umbrella.ThemeContext
export const ServerBox = styled.div({ padding: 4 })
// The client references: in the declarations of the binding and of the hybrid entry.
export const references: unknown[] = [
  web.ThemeScope, web.useThemeClass, web.CacheProvider, web.useMediaQuery, web.useSwitchTheme, web.useSelectTheme,
  umbrella.ThemeScope, hybrid.useThemeClass, hybrid.CacheProvider, hybrid.useMediaQuery, hybrid.useSwitchTheme, hybrid.useSelectTheme,
]
`
  // Under the react-native condition the compiler still reads the shared types of the hybrid entry, and
  // the web types of umber-style/react: that entry has no react-native condition.
  const nativeCondition = `
import { createStyle as createHybrid } from 'umber-style/react-hybrid'
import type { MotionOptions } from 'umber-style/react-hybrid'
import { createStyle as createWeb, useStyleValue } from 'umber-style/react'
import { configure as configureNative } from 'umber-style/react-native'

const theme = { palette: { primary: '#1b5fd1' } }
export const webBox = createWeb(theme).styled('div')({ '&:hover': { opacity: 0.8 }, display: 'grid' })
export const webValue: unknown = useStyleValue
// @ts-expect-error display: grid is web only
export const hybridGrid = createHybrid(theme).styled('div')({ display: 'grid' })
// @ts-expect-error a nested selector at the top level is web only
export const hybridSelector = createHybrid(theme).styled('div')({ '&:hover': { opacity: 0.8 } })
// Under the react-native condition the entry loads the React Native binding, so the native part is checked.
export const hybridNative = createHybrid(theme).styled('div')({ native: { opacity: 0.5 } })
// @ts-expect-error not a style of the platform
export const hybridBogus = createHybrid(theme).styled('div')({ native: { notAStyle: 1 } })
// The animation driver of the hybrid entry is the binding's there (#290).
type Driver = NonNullable<MotionOptions['animated']>
declare const animated: Driver
configureNative({ animated })
export const driver = (motion: ReturnType<Driver['bind']>): Driver => ({
  bind: (context) => ({ ...motion, reduce: (style) => (context.remBase ? style : motion.reduce(style)) }),
  layoutTransition: (timing) => timing,
})
`
  const strict = `
import styled from '@umber-style/styled'
import type { ComponentProps, CSSProperties } from 'react'

declare module '@umber-style/react' {
  interface StyleTypeOptions {
    isStrict: true
  }
}

// @ts-expect-error with the strict switch, a misspelt property is an error
export const Typo = styled.div({ backgroudColor: 'red' })
export const Box = styled.div({ display: 'grid' })
const inline: CSSProperties = { marginTop: 4 }
// @ts-expect-error with the strict switch, the style prop takes no CSSProperties
export const inlineStyle: ComponentProps<typeof Box>['style'] = inline
`
  // The bridge of fixtures/register-bridge, from the packed declarations: a library merges its registry
  // into `Register` of the binding, and an app fills the registry of the library.
  const bridgeLibrary = `
export { StyleSheet, styled, useTheme, withTheme } from '@umber-style/react'
export interface LibraryRegister {}
declare module '@umber-style/react' {
  interface Register extends LibraryRegister {}
}
`
  const bridgeApp = `
import { StyleSheet, styled, useTheme, withTheme } from './lib'

const light = { palette: { primary: '#0000ff' }, onlyLight: 'light' }
const dark = { palette: { primary: '#ffffff' }, onlyDark: 'dark' }
const themes = { light, dark }

declare module './lib' {
  interface LibraryRegister {
    themes: typeof themes
  }
}

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
// The theme of every API: one shape, with the keys that both themes have.
type Shape = { readonly _theme?: never; palette: { primary: string } }
const isTheme = <T>(_ok: Same<T, Shape>) => {}
// What a style function gets: the references of that theme.
type RefsShape = { readonly _theme?: never; palette: { primary: \`var(--\${string})\` } }
const isRefs = <T>(_ok: Same<T, RefsShape>) => {}

export function read() {
  const theme = useTheme()
  isTheme<typeof theme>(true)
  // @ts-expect-error a key that only one of the themes has
  return theme.onlyDark
}
export const Box = styled('div')(({ theme }) => {
  isRefs<typeof theme>(true)
  return { color: theme.palette.primary }
})
export const sheet = StyleSheet.create((theme) => {
  isRefs<typeof theme>(true)
  return { box: { color: theme.palette.primary } }
})
export const Themed = withTheme((props: { theme: Shape }) => props.theme.palette.primary)
`
  // The fallback bridge of fixtures/register-bridge/lib/fallback.d.ts: a library that also gives `Theme` a
  // built-in theme, only while its apps register none, so the two bases of `Theme` never share a key.
  const fallbackLibrary = `
export { styled, themeClass, useTheme } from '@umber-style/react'
export interface LibraryTheme {
  palette: { brand: string; text: string }
}
export interface LibraryRegister {}
export type LibraryFallback = LibraryRegister extends { themes: unknown }
  ? Record<never, never>
  : LibraryTheme
declare module '@umber-style/react' {
  interface Register extends LibraryRegister {}
  interface Theme extends LibraryFallback {}
}
`
  const fallbackRegistered = `
import { styled, themeClass, useTheme } from './lib'

const light = { palette: { primary: '#0000ff', accent: '#ff00ff' }, onlyLight: 'light' }
const dark = { palette: { primary: '#ffffff', accent: '#00ffff' }, onlyDark: 'dark' }
const themes = { light, dark }

declare module './lib' {
  interface LibraryRegister {
    themes: typeof themes
  }
}

export const accent: string = useTheme().palette.accent
// @ts-expect-error a key that only one of the themes has
export const onlyDark = useTheme().onlyDark
// @ts-expect-error the built-in theme of the library is gone once the app registers its themes
export const brand = useTheme().palette.brand
export const Box = styled('div')(({ theme }) => ({ color: theme.palette.accent }))
export const darkClass: string = themeClass(dark)
`
  const fallbackDefault = `
import { styled, themeClass, useTheme } from './lib'

export const brand: string = useTheme().palette.brand
// @ts-expect-error a key that the built-in theme of the library does not have
export const accent = useTheme().palette.accent
export const Box = styled('div')(({ theme }) => ({ color: theme.palette.text }))
export const brandClass: string = themeClass({ palette: { brand: '#ff0000' } })
`
  // The registry filled in the core, for every binding and the umbrella, from the packed declarations.
  const registered = `
import {
  themeClass as reactThemeClass,
  useTheme as useReactTheme,
  when as reactWhen,
} from '@umber-style/react'
import {
  themeClass as nativeThemeClass,
  useTheme as useNativeTheme,
  when as nativeWhen,
} from '@umber-style/react-native'
import { themeClass as vueThemeClass, useTheme as useVueTheme, when as vueWhen } from '@umber-style/vue'
import {
  themeClass as sharedThemeClass,
  useTheme as useSharedTheme,
  when as sharedWhen,
} from 'umber-style/react-hybrid'

const light = { palette: { primary: '#0000ff' }, onlyLight: 'light' }
const dark = { palette: { primary: '#ffffff' }, onlyDark: 'dark' }
const themes = { light, dark }

declare module '@umber-style/core' {
  interface Register {
    themes: typeof themes
  }
}

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
// The theme of every API: one shape, with the keys that both themes have.
type Shape = { readonly _theme?: never; palette: { primary: string } }
const isTheme = <T>(_ok: Same<T, Shape>) => {}

export const react = useReactTheme()
isTheme<typeof react>(true)
export const shared = useSharedTheme()
isTheme<typeof shared>(true)
export const vue = useVueTheme().value
isTheme<typeof vue>(true)
export const native = useNativeTheme()
// @ts-expect-error a key that only one of the themes has
export const missing = native.onlyDark
export const primary: string = native.palette.primary
// themeClass and when take a theme of the app (a declaration that wrote the theme the package was built
// with, { readonly _theme?: never }, rejected it: no properties in common).
export const classes: string[] = [
  reactThemeClass(dark),
  nativeThemeClass(dark),
  vueThemeClass(dark),
  sharedThemeClass(dark),
]
export const keys = [reactWhen(dark, 'dark'), nativeWhen(dark), vueWhen(dark), sharedWhen(dark)]
`
  // The older way, a theme merged into Theme of the core: themeClass and when take a theme of the app.
  const augmented = `
import { themeClass as reactThemeClass, when as reactWhen } from '@umber-style/react'
import { themeClass as nativeThemeClass, when as nativeWhen } from '@umber-style/react-native'
import { themeClass as vueThemeClass, when as vueWhen } from '@umber-style/vue'
import { themeClass as sharedThemeClass, when as sharedWhen } from 'umber-style/react-hybrid'

declare module '@umber-style/core' {
  interface Theme {
    palette: { brand: string }
  }
}

const dark = { palette: { brand: '#ffffff' } }

export const classes: string[] = [
  reactThemeClass(dark),
  nativeThemeClass(dark),
  vueThemeClass({ palette: { brand: '#000000' } }),
  sharedThemeClass(dark),
]
export const keys = [reactWhen(dark, 'dark'), nativeWhen(dark), vueWhen(dark), sharedWhen(dark)]
// @ts-expect-error a key the theme does not have
export const missing = reactThemeClass({ palette: { missing: '#000000' } })
`
  // A CommonJS file of a library: the entries with a default export, imported by name.
  const library = `
import { createCache } from '@umber-style/cache'
import { createInstance as createCssInstance } from '@umber-style/css/create-instance'
import { createInstance } from '@umber-style/server/create-instance'
import { styled } from '@umber-style/styled'

export const cache = createCache({ key: 'lib' })
export const badge: string = createCssInstance({ cache }).css({ margin: 4 })
export const Card = styled.div({ padding: 4 })
export const page: string = createInstance(cache).renderStylesToString('<p></p>')
`
  const ts = join(consumer, 'ts')
  mkdirSync(ts)
  writeFileSync(join(ts, 'entries.ts'), typed)
  writeFileSync(join(ts, 'entries.mts'), typed)
  writeFileSync(join(ts, 'entries.cts'), typed)
  writeFileSync(join(ts, 'server.ts'), server)
  writeFileSync(join(ts, 'native.ts'), nativeCondition)
  writeFileSync(join(ts, 'strict.ts'), strict)
  // The declarations of the core name no DOM global, so a project with no DOM lib (React Native) checks them (#130).
  writeFileSync(
    join(ts, 'nodom.ts'),
    [
      "import type * as core from '@umber-style/core'",
      "import type * as internal from '@umber-style/core/internal'",
      "import type * as testing from '@umber-style/core/testing'",
      'export type Entries = [typeof core, typeof internal, typeof testing]',
      '',
    ].join('\n')
  )
  // The shared style types are declared in the core: a program that imports only the core names them, with
  // no binding in it, and checks the top level of a shared style (#197).
  writeFileSync(
    join(ts, 'sharedCore.ts'),
    [
      "import type { SharedStyleObject } from '@umber-style/core'",
      "export const style: SharedStyleObject = { display: 'flex', padding: 8, web: { display: 'grid' }, native: { elevation: 2 } }",
      '// @ts-expect-error grid is a value of the web only',
      "export const grid: SharedStyleObject = { display: 'grid' }",
      '',
    ].join('\n')
  )
  writeFileSync(join(ts, 'library.cts'), library)
  // A theme that an app or a library extends through one name types every name of the same styling (#267).
  // A module augmentation is global to its program: each case is a program of its own.
  mkdirSync(join(ts, 'augment'))
  const AUGMENTED = {
    '@umber-style/react-hybrid': [
      '@umber-style/react-hybrid',
      'react-hybrid-umber',
      'umber-style/react-hybrid',
    ],
    'umber-style/react-hybrid': ['umber-style/react-hybrid', 'react-hybrid-umber'],
    'react-hybrid-umber': [
      'react-hybrid-umber',
      '@umber-style/react-hybrid',
      'umber-style/react-hybrid',
    ],
    'umber-style/react': [
      'umber-style/react',
      'react-umber',
      '@umber-style/react',
      'umber-style/react-hybrid',
    ],
    'react-umber': ['react-umber', 'umber-style/react', 'react-hybrid-umber'],
    '@umber-style/react': [
      'umber-style/react',
      'react-umber',
      'umber-style/react-hybrid',
      'react-hybrid-umber',
    ],
    'umber-style/react-native': [
      'umber-style/react-native',
      'react-native-umber',
      '@umber-style/react-native',
    ],
    'react-native-umber': ['react-native-umber', 'umber-style/react-native'],
  }
  const augmentFiles = Object.entries(AUGMENTED).map(([augmented, entries]) => {
    const name = augmented.replace(/[@/]/g, '-')
    writeFileSync(
      join(ts, 'augment', `${name}.ts`),
      [
        ...entries.map(
          (entry, i) => `import { styled as styled${i}, useTheme as useTheme${i} } from '${entry}'`
        ),
        `declare module '${augmented}' { interface Theme { augmented: { size: number } } }`,
        ...entries.map((_, i) =>
          [
            `export const size${i}: number = useTheme${i}().augmented.size`,
            '// @ts-expect-error a key that no theme has: the theme is not any',
            `export const missing${i} = useTheme${i}().missing`,
            `export const Box${i} = styled${i}('div')(({ theme }) => {`,
            '  void theme.augmented.size',
            '  // @ts-expect-error a key that no theme has',
            '  void theme.missing',
            '  return {}',
            '})',
          ].join('\n')
        ),
        '',
      ].join('\n')
    )
    return { augmented, name }
  })
  mkdirSync(join(ts, 'bridge'))
  writeFileSync(join(ts, 'bridge', 'lib.d.ts'), bridgeLibrary)
  writeFileSync(join(ts, 'bridge', 'app.ts'), bridgeApp)
  writeFileSync(join(ts, 'registered.ts'), registered)
  writeFileSync(join(ts, 'augmented.ts'), augmented)
  mkdirSync(join(ts, 'fallback'))
  writeFileSync(join(ts, 'fallback', 'lib.d.ts'), fallbackLibrary)
  writeFileSync(join(ts, 'fallback', 'registered.ts'), fallbackRegistered)
  writeFileSync(join(ts, 'fallback', 'default.ts'), fallbackDefault)
  writeFileSync(
    join(ts, 'cookie.ts'),
    `
import { readThemeChoices, themeCookie } from '@umber-style/next/cookie'
import type { CachePlugin, ThemeChoices } from '@umber-style/next/cookie'

export const plugin: CachePlugin = themeCookie()
export const choices: Promise<ThemeChoices> = readThemeChoices()
`
  )
  writeFileSync(
    join(ts, 'next.ts'),
    `
import { createElement } from 'react'
import createCache from '@umber-style/cache'
import { StyleRegistry } from '@umber-style/next'
import type { StyleRegistryProps, UmberCache } from '@umber-style/next'
import lintPlugin, { createRule, isUmberSource, plugin } from '@umber-style/eslint-plugin'
import type { RuleDefinition } from '@umber-style/eslint-plugin'

const cache: UmberCache = createCache({ key: 'smoke' })
const props: StyleRegistryProps = { cache, children: 'x' }
export const registry = createElement(StyleRegistry, props)

const definition: RuleDefinition = { name: 'smoke', meta: { type: 'problem' }, create: () => ({}) }
export const rule = createRule(definition)
export const isUmber: boolean = isUmberSource('umber-style/react')
export const same: boolean = lintPlugin === plugin
export const recommended = plugin.configs.recommended
`
  )
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    lib: ['ES2023', 'DOM'],
    types: ['node'],
    jsx: 'react-jsx',
  }
  const bundler = { ...options, module: 'esnext', moduleResolution: 'bundler' }
  const augmentPrograms = augmentFiles.flatMap(({ augmented, name }) => {
    // The binding of React Native has no server build, and the web binding no react-native one.
    const conditions = /hybrid|^@umber-style\/react$/.test(augmented)
      ? [undefined, 'react-native', 'react-server']
      : augmented.includes('native')
        ? [undefined]
        : [undefined, 'react-server']
    return conditions.map((condition) => [
      `tsconfig.augment-${name}-${condition ?? 'default'}.json`,
      { ...bundler, ...(condition && { customConditions: [condition] }) },
      [`ts/augment/${name}.ts`],
      `a Theme extended through ${augmented} types useTheme and styled, ${condition ?? 'no custom'} condition`,
    ])
  })
  for (const [file, compilerOptions, include, what] of [
    ...augmentPrograms,
    [
      'tsconfig.bundler.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler' },
      ['ts/entries.ts', 'ts/next.ts', 'ts/cookie.ts'],
      'moduleResolution bundler, the Next.js registry included',
    ],
    [
      'tsconfig.node16.json',
      { ...options, module: 'node16', moduleResolution: 'node16' },
      ['ts/entries.mts', 'ts/entries.cts', 'ts/library.cts', 'ts/cookie.ts'],
      'moduleResolution node16, from an ES module and from a CommonJS file, and the default exports by name',
    ],
    [
      'tsconfig.server.json',
      {
        ...options,
        module: 'esnext',
        moduleResolution: 'bundler',
        customConditions: ['react-server'],
      },
      ['ts/server.ts', 'ts/cookie.ts'],
      'the react-server condition: useTheme and readTheme, and no ThemeContext',
    ],
    [
      'tsconfig.native.json',
      {
        ...options,
        module: 'esnext',
        moduleResolution: 'bundler',
        customConditions: ['react-native'],
      },
      ['ts/native.ts'],
      'the react-native condition: the shared types of umber-style/react-hybrid, the web types of umber-style/react',
    ],
    [
      'tsconfig.nodom.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler', lib: ['ES2023'], types: [] },
      ['ts/nodom.ts'],
      'no DOM lib and skipLibCheck off: the declarations of the core name no DOM global',
    ],
    [
      'tsconfig.sharedCore.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler', lib: ['ES2023'], types: [] },
      ['ts/sharedCore.ts'],
      'a program that imports only the core names SharedStyleObject and checks the top level of a shared style, with no DOM lib and skipLibCheck off',
    ],
    [
      'tsconfig.strict.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler' },
      ['ts/strict.ts'],
      'the strict switch, through the StyleTypeOptions of @umber-style/react',
    ],
    [
      'tsconfig.bridge.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler' },
      ['ts/bridge/app.ts'],
      'the bridge: a library registers its themes into Register of @umber-style/react, an app fills them',
    ],
    [
      'tsconfig.registered.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler' },
      ['ts/registered.ts'],
      'Register of the core types the theme of every binding and of the umbrella, themeClass and when included',
    ],
    [
      'tsconfig.augmented.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler' },
      ['ts/augmented.ts'],
      'a theme merged into Theme of the core: themeClass and when of every binding take it',
    ],
    [
      'tsconfig.fallback-registered.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler' },
      ['ts/fallback/registered.ts'],
      'the fallback bridge: a library merges Register and a built-in Theme, an app registers its themes',
    ],
    [
      'tsconfig.fallback-default.json',
      { ...options, module: 'esnext', moduleResolution: 'bundler' },
      ['ts/fallback/default.ts'],
      'the fallback bridge: an app that registers no themes gets the built-in theme of the library',
    ],
  ]) {
    writeFileSync(join(consumer, file), JSON.stringify({ compilerOptions, include }, null, 2))
    const result = run('npx', ['--no-install', 'tsc', '-p', file], { cwd: consumer })
    check(result.isOk, `types: ${what}`)
    if (!result.isOk) console.error(result.out)
  }

  // 5b. The register chain of fixtures/register-bridge, over the tarballs: the styling layer and the
  // design-system layer are built with the declaration emit of the consumer's TypeScript and put in
  // its node_modules as installed libraries, then the app is checked, with its themes registered and
  // with none.
  const chain = join(consumer, 'chain')
  const bridge = join(repoRoot, 'fixtures', 'register-bridge')
  const isSource = (source) => !['node_modules', 'dist'].includes(basename(source))
  for (const layer of ['styling', 'design', 'chain-app']) {
    cpSync(join(bridge, layer), join(chain, layer), { recursive: true, filter: isSource })
  }
  let isChainBuilt = true
  for (const layer of ['styling', 'design']) {
    const built = run('npx', ['--no-install', 'tsc', '-p', `chain/${layer}/tsconfig.json`], {
      cwd: consumer,
    })
    check(built.isOk, `types: the ${layer} layer of the register chain builds its declarations`)
    if (!built.isOk) {
      console.error(built.out)
      isChainBuilt = false
      break
    }
    const installed = join(consumer, 'node_modules', '@umber-fixtures', `register-bridge-${layer}`)
    mkdirSync(installed, { recursive: true })
    cpSync(join(chain, layer, 'package.json'), join(installed, 'package.json'))
    cpSync(join(chain, layer, 'dist'), join(installed, 'dist'), { recursive: true })
  }
  const chainPrograms = [
    ['tsconfig.json', 'registers its themes in the design-system layer: every API reads them'],
    ['tsconfig.default.json', 'registers none: every API reads the built-in theme of the layer'],
  ]
  for (const [project, what] of isChainBuilt ? chainPrograms : []) {
    const result = run('npx', ['--no-install', 'tsc', '-p', `chain/chain-app/${project}`], {
      cwd: consumer,
    })
    check(result.isOk, `types: the app of the register chain ${what}`)
    if (!result.isOk) console.error(result.out)
  }

  // 5c. A library that leaves types to inference (`createCache(...)`, a `css` result), installed as pnpm
  // installs: a package sees only what it lists, so the library, which depends on the React binding
  // alone, cannot resolve `@umber-style/core`. Its declarations, built with `skipLibCheck` off, must name
  // the binding (#111). The flat npm folder above cannot show it: it hands the core to every package.
  const inferredDir = join(work, 'inferred')
  const inferred = join(repoRoot, 'fixtures', 'register-bridge', 'inferred')
  cpSync(inferred, inferredDir, { recursive: true, filter: isSource })
  const tarballUrl = (name) => `file:${join(tarballs, files[name]).replaceAll('\\', '/')}`
  writeFileSync(
    join(inferredDir, 'package.json'),
    JSON.stringify(
      {
        name: 'umber-smoke-inferred',
        private: true,
        type: 'module',
        dependencies: {
          '@umber-style/react': tarballUrl('@umber-style/react'),
          react: readVersion('react', 'devDependencies', 'react'),
          '@types/react': readVersion('react', 'devDependencies', '@types/react'),
          typescript: readVersion('react', 'devDependencies', 'typescript'),
        },
        pnpm: {
          overrides: Object.fromEntries(Object.keys(files).map((name) => [name, tarballUrl(name)])),
        },
      },
      null,
      2
    )
  )
  const isInstalled = run('pnpm', ['install', '--ignore-scripts'], { cwd: inferredDir })
  check(isInstalled.isOk, 'types: the library of inferred types installs under pnpm')
  if (isInstalled.isOk) {
    const emitted = run('pnpm', ['exec', 'tsc', '-p', 'tsconfig.json'], { cwd: inferredDir })
    check(
      emitted.isOk,
      'types: the library of inferred types builds its declarations, skipLibCheck off'
    )
    if (!emitted.isOk) console.error(emitted.out)
    const declarations = readFileSync(join(inferredDir, 'dist', 'index.d.ts'), 'utf8')
    check(
      !declarations.includes('@umber-style/core') && declarations.includes('@umber-style/react'),
      'types: the inferred types of a library that depends on the binding alone name the binding, not the core'
    )
    if (declarations.includes('@umber-style/core')) console.error(declarations)
  } else {
    console.error(isInstalled.out)
  }

  // 5d. A React app with no Vue and no Next.js (#201). npm 7+ and pnpm install a required peer of every
  // package in the tree, and `optional` in `peerDependenciesMeta` applies only to the package that declares
  // it, so a required `vue` in the Vue binding put Vue in every app that installs `umber-style`. From the
  // tarballs, with `react` and `react-dom` only: neither `vue` nor `next` is installed, the install prints
  // no peer warning, the React entries render, and the Vue entry fails naming `vue`. Then the Vue entry
  // with `vue` installed, under both package managers (pnpm's isolated layout shows that the umbrella's
  // pass-through peers let the bindings inside it resolve `vue`).
  const reactApp = {
    react: readVersion('react', 'devDependencies', 'react'),
    'react-dom': readVersion('react', 'devDependencies', 'react-dom'),
  }
  const reactAppCheck = `import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
for (const specifier of ['umber-style/react', 'umber-style/react-hybrid']) {
  const { styled, ThemeProvider } = await import(specifier)
  const Box = styled('div', { name: 'Box' })(({ theme }) => ({ color: theme.palette.primary }))
  const html = renderToStaticMarkup(React.createElement(ThemeProvider, { theme: { palette: { primary: '#1b5fd1' } } }, React.createElement(Box, null, 'x')))
  if (!/class="[^"]*-box-root-\\w+/.test(html) || html.includes('style=')) throw new Error(specifier + ' rendered ' + html)
}
const failure = await import('umber-style/vue').then(() => undefined, (error) => error)
if (!failure) throw new Error('umber-style/vue loaded with no vue-umber installed')
if (!String(failure.message).includes("'vue-umber'")) throw new Error('the error of umber-style/vue does not name vue-umber: ' + failure.message)
`
  const vueAppCheck = `import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
const { styled } = await import('umber-style/vue')
const Box = styled('div', { name: 'Box' })({ padding: 4 })
const html = await renderToString(createSSRApp({ render: () => h(Box, null, () => 'x') }))
if (!/class="[^"]*-box-root-\\w+/.test(html)) throw new Error('no class in ' + html)
`
  const installers = {
    npm: (folder) =>
      run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: folder }),
    pnpm: (folder) => run('pnpm', ['install', '--ignore-scripts'], { cwd: folder }),
  }
  const hasPackage = (tool, folder, name) =>
    tool === 'npm'
      ? existsSync(join(folder, 'node_modules', name))
      : existsSync(join(folder, 'node_modules', '.pnpm')) &&
        readdirSync(join(folder, 'node_modules', '.pnpm')).some((entry) =>
          entry.startsWith(`${name}@`)
        )
  const prepareApp = (tool, label, extra, script) => {
    const folder = join(work, `app-${label}-${tool}`)
    mkdirSync(folder, { recursive: true })
    const overrides = Object.fromEntries(Object.keys(files).map((name) => [name, tarballUrl(name)]))
    writeFileSync(
      join(folder, 'package.json'),
      JSON.stringify(
        {
          name: `umber-smoke-${label}`,
          private: true,
          type: 'module',
          dependencies: { 'umber-style': tarballUrl('umber-style'), ...extra },
          ...(tool === 'npm' ? { overrides } : { pnpm: { overrides } }),
        },
        null,
        2
      )
    )
    writeFileSync(join(folder, 'check.mjs'), script)
    return { folder, installed: installers[tool](folder) }
  }
  // Every entry of the binding, as its packed manifest lists them, with `import` and with `require`, and
  // the placeholder of `./next`, which throws when it renders.
  const bindingEntries = Object.keys(
    JSON.parse(readFileSync(join(extracted, 'react', 'package', 'package.json'), 'utf8')).exports
  ).map((subpath) => `@umber-style/react${subpath.slice(1)}`)
  const bindingCheck = `import { createRequire } from 'node:module'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
const require = createRequire(import.meta.url)
for (const specifier of ${JSON.stringify(bindingEntries)}) {
  await import(specifier)
  require(specifier)
}
const { StyleRegistry } = await import('@umber-style/react/next')
let thrown
try {
  renderToStaticMarkup(React.createElement(StyleRegistry, null, 'x'))
} catch (error) {
  thrown = error.message
}
if (!thrown?.includes("import { StyleRegistry } from '@umber-style/next'")) throw new Error('@umber-style/react/next threw ' + thrown)
`
  for (const tool of ['npm', 'pnpm']) {
    const { folder, installed } = prepareApp(
      tool,
      'react',
      {
        ...reactApp,
        '@umber-style/react': tarballUrl('@umber-style/react'),
        'react-umber': tarballUrl('react-umber'),
        'react-hybrid-umber': tarballUrl('react-hybrid-umber'),
      },
      reactAppCheck
    )
    check(
      installed.isOk,
      `a React app with no Vue and no Next.js installs from the tarballs with ${tool}`
    )
    if (!installed.isOk) {
      console.error(installed.out)
      continue
    }
    check(
      !hasPackage(tool, folder, 'vue') && !hasPackage(tool, folder, 'next'),
      `${tool}: the React app has no vue and no next installed`
    )
    const warned = installed.out.split('\n').filter((line) => /peer|ERESOLVE/i.test(line))
    check(warned.length === 0, `${tool}: the install of the React app prints no peer warning`)
    if (warned.length > 0) console.error(warned.join('\n'))
    const ran = run('node', ['check.mjs'], { cwd: folder })
    check(
      ran.isOk,
      `${tool}: in the React app umber-style/react and umber-style/react-hybrid render, and umber-style/vue fails naming vue-umber`
    )
    if (!ran.isOk) console.error(ran.out)

    writeFileSync(join(folder, 'binding.mjs'), bindingCheck)
    const bound = run('node', ['binding.mjs'], { cwd: folder })
    check(
      bound.isOk,
      `${tool}: with no next installed every entry of @umber-style/react loads (${bindingEntries.join(', ')}), and rendering the StyleRegistry of react/next throws naming @umber-style/next`
    )
    if (!bound.isOk) console.error(bound.out)

    const vueApp = prepareApp(
      tool,
      'vue',
      { vue: readVersion('vue', 'devDependencies', 'vue'), 'vue-umber': tarballUrl('vue-umber') },
      vueAppCheck
    )
    const vueRan = vueApp.installed.isOk
      ? run('node', ['check.mjs'], { cwd: vueApp.folder })
      : vueApp.installed
    check(
      vueRan.isOk,
      `${tool}: in a Vue app with vue installed umber-style/vue renders a styled component with its class`
    )
    if (!vueRan.isOk) console.error(vueRan.out)
    check(!hasPackage(tool, vueApp.folder, 'react'), `${tool}: the Vue app has no react installed`)
  }

  // 5d2. A web app that has no `react-native` type-checks `umber-style/react-hybrid` with `skipLibCheck`
  // off (#278): the declarations of the entry name the types it needs from the core, so they never load
  // `@umber-style/react-native`, which imports the types of `react-native`. The native part takes any
  // key there, because nothing fills it; the `react-native` condition (checked above) fills it.
  const webTypes = prepareApp(
    'pnpm',
    'web-types',
    {
      ...reactApp,
      'react-hybrid-umber': tarballUrl('react-hybrid-umber'),
      typescript: readVersion('react', 'devDependencies', 'typescript'),
      '@types/react': readVersion('react', 'devDependencies', '@types/react'),
    },
    ''
  )
  check(webTypes.installed.isOk, 'types: a web app with umber-style and no react-native installs')
  if (webTypes.installed.isOk) {
    check(
      !hasPackage('pnpm', webTypes.folder, 'react-native'),
      'types: the web app has no react-native installed'
    )
    mkdirSync(join(webTypes.folder, 'ts'))
    writeFileSync(
      join(webTypes.folder, 'ts', 'hybrid.ts'),
      `import { createStyle, StyleSheet, styled } from 'umber-style/react-hybrid'
import type { SharedEntry, StateProps } from 'umber-style/react-hybrid'

const theme = { palette: { primary: '#1b5fd1' } }
export const Box = createStyle(theme).styled('div')({ padding: 4, native: { elevation: 1 }, web: { display: 'grid' } })
export const Plain = styled('div')({ color: 'red' })
export const sheet = StyleSheet.create({ box: { padding: 4 } })
export const entry: SharedEntry = sheet.box
export const state: StateProps = { pressed: true }
`
    )
    writeFileSync(
      join(webTypes.folder, 'tsconfig.json'),
      JSON.stringify(
        {
          compilerOptions: {
            strict: true,
            noEmit: true,
            skipLibCheck: false,
            module: 'esnext',
            moduleResolution: 'bundler',
            lib: ['ES2023', 'DOM'],
            types: [],
            jsx: 'react-jsx',
          },
          include: ['ts/hybrid.ts'],
        },
        null,
        2
      )
    )
    const typed = run('pnpm', ['exec', 'tsc', '-p', 'tsconfig.json'], { cwd: webTypes.folder })
    check(
      typed.isOk,
      'types: umber-style/react-hybrid type-checks in a web app with no react-native, skipLibCheck off'
    )
    if (!typed.isOk) console.error(typed.out)
  } else {
    console.error(webTypes.installed.out)
  }

  // 5e. The web half of `@umber-style/motion/react-hybrid` under a strict install (#273). It imports
  // `@umber-style/react`, an optional peer of motion, so the app installs it itself: the umbrella is not
  // in this app and pnpm runs with no hoisting, so only the app's own dependencies resolve. With the
  // binding the entry renders a component that uses a hook; without it the import fails naming it.
  const hybridCheck = `import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
const failure = await import('@umber-style/motion/react-hybrid').then(() => undefined, (error) => error)
if (process.argv[2] === 'missing') {
  if (!failure) throw new Error('the entry loaded with no @umber-style/react installed')
  if (!String(failure.message).includes('@umber-style/react')) throw new Error('the error does not name @umber-style/react: ' + failure.message)
} else {
  if (failure) throw failure
  const { useMotionValue } = await import('@umber-style/motion/react-hybrid')
  const Meter = () => React.createElement('p', null, String(useMotionValue(7).get()))
  const html = renderToStaticMarkup(React.createElement(Meter))
  if (html !== '<p>7</p>') throw new Error('rendered ' + html)
}
`
  const prepareStrict = (label, withBinding) => {
    const folder = join(work, `app-hybrid-${label}`)
    mkdirSync(folder, { recursive: true })
    const overrides = Object.fromEntries(Object.keys(files).map((name) => [name, tarballUrl(name)]))
    writeFileSync(
      join(folder, 'package.json'),
      JSON.stringify(
        {
          name: `umber-smoke-hybrid-${label}`,
          private: true,
          type: 'module',
          dependencies: {
            '@umber-style/motion': tarballUrl('@umber-style/motion'),
            ...(withBinding ? { '@umber-style/react': tarballUrl('@umber-style/react') } : {}),
            ...reactApp,
          },
          pnpm: { overrides },
        },
        null,
        2
      )
    )
    writeFileSync(
      join(folder, '.npmrc'),
      'node-linker=isolated\nhoist=false\npublic-hoist-pattern=\n'
    )
    writeFileSync(join(folder, 'check.mjs'), hybridCheck)
    return { folder, installed: installers.pnpm(folder) }
  }
  for (const [label, withBinding, what] of [
    [
      'with',
      true,
      'with @umber-style/react installed, @umber-style/motion/react-hybrid renders a component that uses useMotionValue',
    ],
    [
      'without',
      false,
      'without @umber-style/react, @umber-style/motion/react-hybrid fails with an error that names it',
    ],
  ]) {
    const app = prepareStrict(label, withBinding)
    const ran = app.installed.isOk
      ? run('node', ['check.mjs', withBinding ? 'present' : 'missing'], { cwd: app.folder })
      : app.installed
    check(ran.isOk, `pnpm, strict install (no hoisting, no umbrella): ${what}`)
    if (!ran.isOk) console.error(ran.out)
  }

  // 5f. The layout hook with no animation library installed (#309): its subpaths load, from import and
  // from require, under the `react-native` condition and without it, and with no driver configured the
  // hook gives no props.
  const layoutApp = join(work, 'app-layout')
  mkdirSync(layoutApp, { recursive: true })
  writeFileSync(
    join(layoutApp, 'package.json'),
    JSON.stringify(
      {
        name: 'umber-smoke-layout',
        private: true,
        type: 'module',
        dependencies: {
          '@umber-style/motion': tarballUrl('@umber-style/motion'),
          ...reactApp,
          typescript: readVersion('react', 'devDependencies', 'typescript'),
          '@types/react': readVersion('react', 'devDependencies', '@types/react'),
        },
        pnpm: {
          overrides: Object.fromEntries(Object.keys(files).map((name) => [name, tarballUrl(name)])),
        },
      },
      null,
      2
    )
  )
  writeFileSync(
    join(layoutApp, '.npmrc'),
    'node-linker=isolated\nhoist=false\npublic-hoist-pattern=\n'
  )
  writeFileSync(
    join(layoutApp, 'check.mjs'),
    `import { createRequire } from 'node:module'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
const require = createRequire(import.meta.url)
for (const specifier of ['@umber-style/motion/react-native/layout', '@umber-style/motion/react-hybrid/layout']) {
  for (const module of [await import(specifier), require(specifier)]) {
    let props
    renderToStaticMarkup(React.createElement(() => { props = module.useLayoutTransition({ duration: 200 }); return null }))
    if (JSON.stringify(props) !== '{}') throw new Error(specifier + ' gave ' + JSON.stringify(props))
  }
}
`
  )
  const layoutInstalled = installers.pnpm(layoutApp)
  for (const peer of ['react-native-reanimated', 'react-native-worklets']) {
    check(!hasPackage('pnpm', layoutApp, peer), `the layout hook's app has no ${peer} installed`)
  }
  for (const [flags, condition] of [
    [[], 'no condition'],
    [['--conditions=react-native'], 'the react-native condition'],
  ]) {
    const ran = layoutInstalled.isOk
      ? run('node', [...flags, 'check.mjs'], { cwd: layoutApp })
      : layoutInstalled
    check(
      ran.isOk,
      `${condition}: useLayoutTransition loads and renders with no react-native-reanimated installed`
    )
    if (!ran.isOk) console.error(ran.out)
  }
  // Its declarations too (#315): they name no type of the animation library.
  writeFileSync(
    join(layoutApp, 'layout.ts'),
    `import { useLayoutTransition } from '@umber-style/motion/react-native/layout'
import { useLayoutTransition as useSharedLayoutTransition } from '@umber-style/motion/react-hybrid/layout'
export const props = useLayoutTransition({ duration: 200 })
export const shared = useSharedLayoutTransition({ duration: 200 })
`
  )
  for (const [customConditions, condition] of [
    [[], 'no condition'],
    [['react-native'], 'the react-native condition'],
  ]) {
    writeFileSync(
      join(layoutApp, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          module: 'esnext',
          moduleResolution: 'bundler',
          customConditions,
          lib: ['ES2023', 'DOM'],
          types: [],
        },
        files: ['layout.ts'],
      })
    )
    const typed = layoutInstalled.isOk
      ? run('pnpm', ['exec', 'tsc', '-p', 'tsconfig.json'], { cwd: layoutApp })
      : layoutInstalled
    check(
      typed.isOk,
      `types, ${condition}: the layout subpaths type-check with no react-native-reanimated, skipLibCheck off`
    )
    if (!typed.isOk) console.error(typed.out)
  }

  // 6. An older patch of the same minor on the newly packed core (#116). From 0.11.3 the siblings are
  // pinned exactly, so a fresh install of an older patch brings its own core; but an app, or a library that
  // pins another patch of the core, can still hold two copies, and the older bindings of 0.11.2 and below
  // took the newest core of the minor through a caret. The step forces the packed core under the older
  // bindings with npm `overrides`: a patch must keep the internal entry of the core working with every
  // binding of the minor at or below it. Skipped on `x.y.0`, which has no such patch.
  // SMOKE_CORE_VERSION and SMOKE_PREVIOUS_VERSION are for proving the step against releases on npm (a core
  // from npm instead of the tarball, one previous version for every package; smoke-packed.md).
  const proofCore = process.env.SMOKE_CORE_VERSION
  const proofPrevious = process.env.SMOKE_PREVIOUS_VERSION
  const coreVersion = proofCore ?? readManifest('core').version
  const readPrevious = ({ dir, name }) =>
    proofPrevious ??
    pickPreviousPatch(
      readManifest(dir).version,
      // npm writes its warnings to the same stream: read the quoted versions and nothing else.
      (
        readOutput(run('npm', ['view', name, 'versions', '--json']), `npm view ${name}`).match(
          /"\d+\.\d+\.\d+[^"]*"/g
        ) ?? []
      ).map((quoted) => JSON.parse(quoted))
    )
  const previousCore = readPrevious(PACKAGES[0])
  if (previousCore === undefined) {
    console.log(
      `skip ${coreVersion} is the first of its minor: it has no previous patch to run against, and a minor may change the internal entry of the core`
    )
  } else {
    const installed = ['react', 'react-native', 'vue', 'cache', 'server']
      .map((dir) => PACKAGES.find((entry) => entry.dir === dir))
      .map((entry) => [entry.name, readPrevious(entry)])
      .filter(([, version]) => version !== undefined)
    const coreSource = proofCore ?? tarballUrl('@umber-style/core')
    const peers = {
      react: readVersion('react', 'devDependencies', 'react'),
      'react-dom': readVersion('react', 'devDependencies', 'react-dom'),
      vue: readVersion('vue', 'devDependencies', 'vue'),
      'react-native': `file:${join(consumer, 'react-native-stub').replaceAll('\\', '/')}`,
    }
    const prepare = (folder, dependencies, overrides, script) => {
      mkdirSync(folder, { recursive: true })
      writeFileSync(
        join(folder, 'package.json'),
        JSON.stringify(
          { name: 'umber-smoke-previous', private: true, type: 'module', dependencies, overrides },
          null,
          2
        )
      )
      writeFileSync(join(folder, 'check.mjs'), script)
      return run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: folder })
    }
    const verify = (installResult, folder, what) => {
      const ran = installResult.isOk ? run('node', ['check.mjs'], { cwd: folder }) : installResult
      check(ran.isOk, what)
      if (!ran.isOk) console.error(ran.out)
    }

    // 6a. The previous patch of each binding, cache and server, on the packed core: each defines a styled
    // component with its `styled` export and renders it on the server with its class.
    const olderDir = join(work, 'older')
    verify(
      prepare(
        olderDir,
        { ...Object.fromEntries(installed), '@umber-style/core': coreSource, ...peers },
        { '@umber-style/core': '$@umber-style/core' },
        `import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
const has = ${JSON.stringify(installed.map(([name]) => name))}
const expectClass = (html) => { if (!/class="[^"]*css-box-root-\\w+/.test(html)) throw new Error('no class in ' + html) }
if (has.includes('@umber-style/react')) {
  const { styled } = await import('@umber-style/react')
  expectClass(renderToStaticMarkup(React.createElement(styled('div', { name: 'Box' })({ padding: 4 }), null, 'x')))
}
if (has.includes('@umber-style/vue')) {
  const { styled } = await import('@umber-style/vue')
  const Box = styled('div', { name: 'Box' })({ padding: 4 })
  expectClass(await renderToString(createSSRApp({ render: () => h(Box, null, () => 'x') })))
}
if (has.includes('@umber-style/react-native')) {
  const { styled } = await import('@umber-style/react-native')
  const { View } = await import('react-native')
  renderToStaticMarkup(React.createElement(styled(View, { name: 'Box' })({ padding: 4 })))
}
if (has.includes('@umber-style/cache') && has.includes('@umber-style/server') && has.includes('@umber-style/react')) {
  const cache = (await import('@umber-style/cache')).default({ key: 'older' })
  const page = (await import('@umber-style/react')).createStyle({}, { cache, hasServerStyleElements: false })
  const Card = page.styled('div', { name: 'Card' })({ margin: 2 })
  const tags = (await import('@umber-style/server/create-instance')).default(cache).renderStylesToString(renderToStaticMarkup(React.createElement(Card, null, 'x')))
  if (!tags.includes('<style data-umber="older-global">')) throw new Error('no data-umber tags in ' + tags)
}
`
      ),
      olderDir,
      `older patches (${installed.map(([name, version]) => `${name.replace('@umber-style/', '')} ${version}`).join(', ')}) on the core ${coreVersion}: a styled component is defined, renders on the server and gets its class`
    )

    // 6b. Two copies of the core in one app: a dependency pins the previous patch's core, the app uses the
    // packed one. Both render, and the development warning of the second copy names both versions.
    const twoDir = join(work, 'two-copies')
    mkdirSync(join(twoDir, 'pinned'), { recursive: true })
    writeFileSync(
      join(twoDir, 'pinned', 'package.json'),
      JSON.stringify({
        name: 'pinned',
        version: '1.0.0',
        type: 'module',
        main: 'index.js',
        dependencies: { '@umber-style/core': previousCore },
      })
    )
    writeFileSync(
      join(twoDir, 'pinned', 'index.js'),
      "import { createEngine } from '@umber-style/core'\nexport const engine = createEngine({ prefix: 'old' })\n"
    )
    verify(
      prepare(
        twoDir,
        { pinned: 'file:pinned', '@umber-style/core': coreSource },
        {},
        `process.env.NODE_ENV = 'development'
const warnings = []
console.warn = (message) => warnings.push(message)
const { engine: old } = await import('pinned')
const { createEngine } = await import('@umber-style/core')
const fresh = createEngine({ prefix: 'new' })
const oldClass = old.css({ color: 'red' })
const freshClass = fresh.css({ color: 'blue' })
if (!old.cache.extract().css.includes('.' + oldClass + '{color:red;}')) throw new Error('no rule of the pinned copy')
if (!fresh.cache.extract().css.includes('.' + freshClass + '{color:blue;}')) throw new Error('no rule of the app copy')
const warning = warnings.find((message) => message.includes('@umber-style/core ${coreVersion} is loaded next to @umber-style/core ${previousCore}'))
if (!warning) throw new Error('no warning naming both versions in ' + JSON.stringify(warnings))
`
      ),
      twoDir,
      `two copies of the core, ${previousCore} pinned by a dependency and ${coreVersion} in the app: both render, and the warning names both versions`
    )
  }
  // 7. Each package of a platform installs alone, with its framework: no binding of another platform
  // comes with it, and one copy of the core is installed and loaded (#267).
  const BINDINGS = ['@umber-style/react', '@umber-style/vue', '@umber-style/react-native']
  const react = readVersion('react', 'devDependencies', 'react')
  const ALONE = [
    {
      name: '@umber-style/react-hybrid',
      frameworks: { react, 'react-native': 'file:./react-native-stub' },
      bindings: ['@umber-style/react', '@umber-style/react-native'],
      entry: '@umber-style/react-hybrid',
    },
    {
      name: 'react-umber',
      frameworks: { react },
      bindings: ['@umber-style/react'],
      entry: 'react-umber',
    },
    {
      name: 'vue-umber',
      frameworks: { vue: readVersion('vue', 'devDependencies', 'vue') },
      bindings: ['@umber-style/vue'],
      entry: 'vue-umber',
    },
    {
      name: 'react-native-umber',
      frameworks: { react, 'react-native': 'file:./react-native-stub' },
      bindings: ['@umber-style/react-native'],
      entry: 'react-native-umber',
    },
    {
      name: 'react-hybrid-umber',
      frameworks: { react, 'react-native': 'file:./react-native-stub' },
      bindings: ['@umber-style/react', '@umber-style/react-native'],
      entry: 'react-hybrid-umber',
    },
  ]
  /** Every package of a `node_modules` folder, nested ones too, as `{ name, dir }`. */
  const listInstalled = (modules) =>
    !existsSync(modules)
      ? []
      : readdirSync(modules, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
          .flatMap((entry) =>
            entry.name.startsWith('@')
              ? readdirSync(join(modules, entry.name)).map((child) => `${entry.name}/${child}`)
              : [entry.name]
          )
          .flatMap((name) => {
            const dir = join(modules, ...name.split('/'))
            return [{ name, dir }, ...listInstalled(join(dir, 'node_modules'))]
          })
  const measureFolder = (dir) =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .reduce((sum, entry) => sum + statSync(join(entry.parentPath, entry.name)).size, 0)
  const familyNames = new Set(PACKAGES.map((entry) => entry.name))
  for (const { name, frameworks, bindings, entry } of ALONE) {
    const app = join(work, `alone-${name.replace('/', '-')}`)
    mkdirSync(app)
    writeFileSync(
      join(app, 'package.json'),
      JSON.stringify({
        name: `umber-smoke-alone-${name.replace(/[@/]/g, '')}`,
        private: true,
        dependencies: { [name]: `file:../tarballs/${files[name]}`, ...frameworks },
        // The siblings at the tarballs: an override adds nothing to the tree, it only says where from.
        overrides: Object.fromEntries(
          Object.entries(files)
            .filter(([other]) => other !== name)
            .map(([other, tarball]) => [other, `file:../tarballs/${tarball}`])
        ),
      })
    )
    if ('react-native' in frameworks)
      cpSync(join(consumer, 'react-native-stub'), join(app, 'react-native-stub'), {
        recursive: true,
      })
    // With the stand-in for react-native, npm 11 fails to place peers ("reading 'matches'"): those
    // installs take no peer, so what they bring is what the dependencies of the packages name. Every peer
    // of the family's platform packages is optional, which is checked below.
    const flags = ['install', '--no-audit', '--no-fund', '--ignore-scripts']
    if ('react-native' in frameworks) flags.push('--legacy-peer-deps')
    readOutput(run('npm', flags, { cwd: app }), `npm install of ${name} alone`)
    const manifest = readManifest(PACKAGES.find((item) => item.name === name).dir)
    check(
      Object.keys(manifest.peerDependencies ?? {}).every(
        (peer) => manifest.peerDependenciesMeta?.[peer]?.optional === true
      ),
      `${name}: every peer is optional`
    )
    const installed = listInstalled(join(app, 'node_modules'))
    const family = installed.filter((item) => familyNames.has(item.name))
    const names = family.map((item) => item.name)
    const found = BINDINGS.filter((binding) => names.includes(binding))
    check(
      found.sort().join() === [...bindings].sort().join(),
      `${name} alone brings the bindings of its platform only (${found.join(', ')})`
    )
    const others = ['react', 'vue', 'react-native', 'next'].filter(
      (framework) => !(framework in frameworks) && installed.some((item) => item.name === framework)
    )
    check(others.length === 0, `${name} alone installs no other framework ${others.join(', ')}`)
    const cores = names.filter((installedName) => installedName === '@umber-style/core')
    check(
      cores.length === 1,
      `${name} alone installs one copy of @umber-style/core (${cores.length})`
    )
    writeFileSync(
      join(app, 'load.cjs'),
      `const entry = require(${JSON.stringify(entry)})
if (typeof entry.styled !== 'function') throw new Error('no styled')
const roots = new Set(Object.keys(require.cache).map((file) => file.replaceAll('\\\\', '/')).filter((file) => file.includes('/@umber-style/core/')).map((file) => file.slice(0, file.indexOf('/@umber-style/core/'))))
if (roots.size !== 1) throw new Error('copies of the core loaded: ' + [...roots].join(', '))
import(${JSON.stringify(entry)}).then((esm) => { if (typeof esm.styled !== 'function') throw new Error('no styled from import') })
`
    )
    const load = run('node', ['load.cjs'], { cwd: app })
    check(load.isOk, `${name} alone: ${entry} loads, with one copy of @umber-style/core`)
    if (!load.isOk) console.error(load.out)
    const bytes = family.reduce((sum, item) => sum + measureFolder(item.dir), 0)
    console.log(
      `     ${name} alone: ${family.length} packages of the family, ${bytes} bytes (${names.sort().join(', ')})`
    )
  }

  // 8. The umbrella takes the package of each platform as an optional peer (#267): an app installs
  // `umber-style` and the package of its platform. Each install is strict: npm as it is, pnpm with no
  // hoisting. The frameworks are the app's own.
  const stubs = ['react-native', 'next', 'reanimated', 'worklets']
  const toolBin = (path) => join(consumer, 'node_modules', ...path)
  const plain = (text) => text.replaceAll(/\u001b\[[0-9;]*m/g, '')
  const prepare = (tool, label, dependencies, pinned = {}) => {
    const folder = join(work, `peer-${label}-${tool}`)
    mkdirSync(folder)
    for (const stubName of stubs)
      cpSync(join(consumer, `${stubName}-stub`), join(folder, `${stubName}-stub`), {
        recursive: true,
      })
    // A direct dependency needs no override, but one that a sibling depends on too: `pinned` names it.
    const overrides = Object.fromEntries(
      Object.keys(files)
        .filter((name) => !(name in dependencies) || name in pinned)
        .map((name) => [name, tarballUrl(name)])
    )
    writeFileSync(
      join(folder, 'package.json'),
      JSON.stringify({
        name: `umber-smoke-peer-${label}`,
        private: true,
        type: 'module',
        dependencies,
        ...(tool === 'npm' ? { overrides } : { pnpm: { overrides } }),
      })
    )
    // pnpm with no hoisting; npm has no such settings and warns about them.
    if (tool === 'pnpm')
      writeFileSync(
        join(folder, '.npmrc'),
        'node-linker=isolated\nhoist=false\npublic-hoist-pattern=\n'
      )
    const args = ['install', '--ignore-scripts']
    if (tool === 'npm') {
      args.push('--no-audit', '--no-fund')
      // With the stand-in for react-native, npm 11 fails to place peers ("reading 'matches'").
      if ('react-native' in dependencies) args.push('--legacy-peer-deps')
    }
    return { folder, installed: run(tool, args, { cwd: folder }) }
  }
  const family = new Set(PACKAGES.map((item) => item.name))
  /** The packages of the family that an install put on disk, one for each copy. */
  const listFamily = (tool, folder) =>
    tool === 'npm'
      ? listInstalled(join(folder, 'node_modules'))
          .map((item) => item.name)
          .filter((name) => family.has(name))
      : readdirSync(join(folder, 'node_modules', '.pnpm'))
          .map((entry) => entry.slice(0, entry.indexOf('@', 1)).replace('+', '/'))
          .filter((name) => family.has(name))
  const versionOf = (name) => readVersion('react', 'devDependencies', name)
  const reactDeps = {
    react,
    'react-dom': versionOf('react-dom'),
    '@types/react': versionOf('@types/react'),
  }
  const nativeDeps = {
    react,
    '@types/react': versionOf('@types/react'),
    'react-native': 'file:./react-native-stub',
    'react-native-reanimated': 'file:./reanimated-stub',
    'react-native-worklets': 'file:./worklets-stub',
  }
  const vueDeps = { vue: readVersion('vue', 'devDependencies', 'vue') }
  const PLATFORMS = {
    react: { umbrella: 'react-umber', frameworks: reactDeps },
    vue: { umbrella: 'vue-umber', frameworks: vueDeps },
    'react-native': { umbrella: 'react-native-umber', frameworks: nativeDeps },
    'react-hybrid': { umbrella: 'react-hybrid-umber', frameworks: { ...reactDeps, ...nativeDeps } },
  }
  // A name that each path has, by what follows the platform in the path.
  const NAMES = {
    '': 'createStyle',
    motion: 'transition',
    'motion/hooks': 'useToggle',
    ...Object.fromEntries(NATIVE_HOOKS.map((hook) => [`motion/hooks/${hook}`, hook])),
    animated: 'animated',
    rtl: 'rtl',
    'is-prop-valid': 'isPropValid',
    testing: 'resetForTests',
  }
  const umbrellaPackage = join(extracted, 'umber-style', 'package')
  const umbrellaPaths = Object.keys(
    expandPatterns(
      JSON.parse(readFileSync(join(umbrellaPackage, 'package.json'), 'utf8')).exports,
      umbrellaPackage
    )
  ).map((subpath) => subpath.slice(2))
  const pathsOf = (platform) =>
    umbrellaPaths.filter((path) => path === platform || path.startsWith(`${platform}/`))
  const createUse = (platform) => {
    const imports = pathsOf(platform).map(
      (path, i) =>
        `import { ${NAMES[path.slice(platform.length + 1)]} as n${i} } from 'umber-style/${path}'`
    )
    const list = imports.map((_, i) => `n${i}`).join(', ')
    return `${imports.join('\n')}\nexport const used: unknown[] = [${list}]\n`
  }
  const compile = (folder, extra) =>
    run(
      'node',
      [
        toolBin(['typescript', 'bin', 'tsc']),
        ...[
          '--noEmit',
          '--strict',
          '--module',
          'esnext',
          '--moduleResolution',
          'bundler',
          '--ignoreConfig',
        ],
        ...extra,
        'use.ts',
      ],
      { cwd: folder }
    )
  const build = (folder) =>
    run('node', [toolBin(['vite', 'bin', 'vite.js']), 'build'], { cwd: folder })
  const writeUse = (folder, source) => {
    writeFileSync(join(folder, 'use.ts'), source)
    writeFileSync(
      join(folder, 'main.js'),
      source.replace('export const used: unknown[] =', 'document.title =')
    )
    writeFileSync(join(folder, 'index.html'), '<script type="module" src="/main.js"></script>')
  }
  const readRoots = (marker) =>
    `new Set(Object.keys(require.cache).map((file) => file.replaceAll('\\\\', '/')).filter((file) => file.includes('${marker}')).map((file) => file.slice(0, file.lastIndexOf('${marker}'))))`
  for (const tool of ['npm', 'pnpm']) {
    const alone = prepare(tool, 'alone', { 'umber-style': tarballUrl('umber-style') })
    check(alone.installed.isOk, `${tool}: umber-style installs alone`)
    if (!alone.installed.isOk) console.error(alone.installed.out)
    else {
      const found = listFamily(tool, alone.folder)
      check(
        found.join() === 'umber-style',
        `${tool}: umber-style alone installs nothing else of the family (${found.join(', ')})`
      )
      const warned = alone.installed.out
        .split('\n')
        .filter((line) => /peer|ERESOLVE|warn/i.test(line))
      check(
        warned.length === 0,
        `${tool}: the install of umber-style alone warns nothing ${warned.join(' | ')}`
      )
    }

    for (const [platform, { umbrella, frameworks }] of Object.entries(PLATFORMS)) {
      const app = prepare(tool, platform, {
        'umber-style': tarballUrl('umber-style'),
        [umbrella]: tarballUrl(umbrella),
        ...frameworks,
      })
      check(app.installed.isOk, `${tool}: umber-style and ${umbrella} install`)
      if (!app.installed.isOk) {
        console.error(app.installed.out)
        continue
      }
      const names = pathsOf(platform).map((path) => `umber-style/${path}`)
      writeFileSync(
        join(app.folder, 'load.mjs'),
        `import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
for (const specifier of ${JSON.stringify(names)}) {
  require(specifier)
  await import(specifier)
}
const roots = ${readRoots('/@umber-style/core/')}
if (roots.size !== 1) throw new Error('copies of the core loaded: ' + [...roots].join(', '))
`
      )
      const loaded = run('node', ['load.mjs'], { cwd: app.folder })
      check(
        loaded.isOk,
        `${tool}: with ${umbrella} every path of umber-style/${platform} loads, over one core (${names.length})`
      )
      if (!loaded.isOk) console.error(loaded.out)
      const cores = listFamily(tool, app.folder).filter((name) => name === '@umber-style/core')
      check(
        cores.length === 1,
        `${tool}: umber-style and ${umbrella} install one @umber-style/core (${cores.length})`
      )
      writeUse(app.folder, createUse(platform))
      const built = build(app.folder)
      check(
        built.isOk,
        `${tool}: with ${umbrella} vite build of every path of umber-style/${platform}`
      )
      if (!built.isOk) console.error(plain(built.out))
      const typed = compile(app.folder, ['--skipLibCheck'])
      check(
        typed.isOk,
        `${tool}: with ${umbrella} every path of umber-style/${platform} type-checks`
      )
      if (!typed.isOk) console.error(typed.out)
    }

    const both = prepare(tool, 'both', {
      'umber-style': tarballUrl('umber-style'),
      'react-umber': tarballUrl('react-umber'),
      'vue-umber': tarballUrl('vue-umber'),
      ...reactDeps,
      ...vueDeps,
    })
    const bothCores = both.installed.isOk
      ? listFamily(tool, both.folder).filter((name) => name === '@umber-style/core').length
      : 0
    check(
      bothCores === 1,
      `${tool}: two platforms side by side share one @umber-style/core (${bothCores})`
    )

    // The package of the platform forgotten: what each tool says.
    const missing = prepare(tool, 'missing', {
      'umber-style': tarballUrl('umber-style'),
      ...reactDeps,
    })
    writeUse(
      missing.folder,
      "import { styled } from 'umber-style/react'\nexport const used: unknown[] = [styled]\n"
    )
    writeFileSync(
      join(missing.folder, 'load.mjs'),
      `import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const fromImport = await import('umber-style/react').then(() => undefined, (error) => error)
let fromRequire
try {
  require('umber-style/react')
} catch (error) {
  fromRequire = error
}
for (const error of [fromImport, fromRequire]) {
  if (!error?.message.includes("'react-umber'")) throw new Error('the error does not name react-umber: ' + error?.message)
}
console.log('     node import: ' + fromImport.code + ': ' + fromImport.message.split('\\n')[0])
console.log('     node require: ' + fromRequire.code + ': ' + fromRequire.message.split('\\n')[0])
`
    )
    const loaded = run('node', ['load.mjs'], { cwd: missing.folder })
    check(
      loaded.isOk,
      `${tool}: without react-umber, Node fails to load umber-style/react and names it`
    )
    console.log(loaded.out)
    const built = build(missing.folder)
    check(!built.isOk, `${tool}: without react-umber, vite build of umber-style/react fails`)
    console.log(
      plain(built.out)
        .split('\n')
        .filter((line) => line.includes('MISSING') || line.includes('react-umber'))
        .join('\n')
    )
    for (const [label, extra] of [
      ['skipLibCheck', ['--skipLibCheck']],
      ['no skipLibCheck', []],
    ]) {
      const typed = compile(missing.folder, extra)
      check(
        !typed.isOk,
        `${tool}: without react-umber, umber-style/react does not type-check (${label})`
      )
      console.log(
        typed.out
          .split('\n')
          .filter((line) => line.includes('TS2'))
          // Indented: GitHub reports a line that starts as an error of the compiler, also an expected one.
          .map((line) => `       expected: ${line}`)
          .join('\n')
      )
    }

    // Another version of react-umber than the one umber-style names.
    const other = join(work, `other-version-${tool}`)
    mkdirSync(other)
    cpSync(join(extracted, 'react-umber', 'package'), join(other, 'package'), { recursive: true })
    const manifest = JSON.parse(readFileSync(join(other, 'package', 'package.json'), 'utf8'))
    writeFileSync(
      join(other, 'package', 'package.json'),
      JSON.stringify({ ...manifest, version: '0.0.1' })
    )
    readOutput(
      run('npm', ['pack', '--ignore-scripts'], { cwd: join(other, 'package') }),
      'npm pack'
    )
    const mismatch = prepare(tool, 'mismatch', {
      'umber-style': tarballUrl('umber-style'),
      'react-umber': `file:${join(other, 'package', 'react-umber-0.0.1.tgz').replaceAll('\\', '/')}`,
      ...reactDeps,
    })
    const said = plain(mismatch.installed.out)
      .split('\n')
      .filter((line) => /ERESOLVE|peer|react-umber/i.test(line))
      .slice(0, 12)
    check(
      said.length > 0,
      `${tool}: an install with another version of react-umber says so (the install ${mismatch.installed.isOk ? 'succeeds' : 'fails'})`
    )
    console.log(said.join('\n'))
  }

  // 9. A Next.js app installs `@umber-style/next` itself (#267): beside `react-umber`, with or without
  // `umber-style`, one copy of the binding and one of the core, with npm and with a pnpm that hoists nothing.
  for (const [label, direct] of [
    ['react-umber', ['react-umber', '@umber-style/next']],
    ['umber-style', ['umber-style', 'react-umber', '@umber-style/next']],
  ]) {
    for (const tool of ['npm', 'pnpm']) {
      const app = prepare(tool, `next-${label}`, {
        ...Object.fromEntries(direct.map((name) => [name, tarballUrl(name)])),
        react,
        'react-dom': versionOf('react-dom'),
        next: 'file:./next-stub',
      })
      const what = `${tool}: ${direct.join(' + ')}`
      check(app.installed.isOk, `${what} install side by side`)
      if (!app.installed.isOk) {
        console.error(app.installed.out)
        continue
      }
      writeFileSync(
        join(app.folder, 'copies.cjs'),
        `require('${label === 'umber-style' ? 'umber-style/react' : 'react-umber'}')
require('@umber-style/next')
for (const [name, roots] of [['react', ${readRoots('/@umber-style/react/')}], ['core', ${readRoots('/@umber-style/core/')}]]) {
  if (roots.size !== 1) throw new Error('copies of @umber-style/' + name + ' loaded: ' + [...roots].join(', '))
}
`
      )
      const loaded = run('node', ['copies.cjs'], { cwd: app.folder })
      check(loaded.isOk, `${what} load one @umber-style/react and one @umber-style/core`)
      if (!loaded.isOk) console.error(loaded.out)
      const counts = ['@umber-style/react', '@umber-style/core'].map(
        (name) => listFamily(tool, app.folder).filter((found) => found === name).length
      )
      check(
        counts.every((count) => count === 1),
        `${what}: one @umber-style/react and one @umber-style/core are installed (${counts.join(', ')})`
      )
    }
  }

  // 10. `vite` is an optional peer of `@umber-style/turbopack-next` (#417): an app that only uses
  // `/runtime` installs none and builds, `withUmber` without it stops the build and names it, and with it
  // the app compiles. With npm, and with a pnpm that hoists nothing.
  /** Every entry under `folder`. A link is listed and not followed: a recursive read follows a junction. */
  const listEntries = (folder) =>
    readdirSync(folder, { withFileTypes: true }).flatMap((entry) => [
      entry,
      ...(entry.isDirectory() ? listEntries(join(folder, entry.name)) : []),
    ])
  /** The size of the files of an install, each once: a link of pnpm is not followed. */
  const measureInstall = (folder) =>
    listEntries(join(folder, 'node_modules'))
      .filter((entry) => entry.isFile())
      .reduce((sum, entry) => sum + statSync(join(entry.parentPath, entry.name)).size, 0)
  const listBundlers = (folder) =>
    listEntries(join(folder, 'node_modules'))
      .filter((entry) => !entry.isFile() && (entry.name === 'vite' || entry.name === 'rolldown'))
      .map((entry) => join(entry.parentPath, entry.name))
  /** `next build` of the app in `folder`, with the CSS files and the first page that it wrote. */
  const buildNext = (folder) => {
    const cwd = realpathSync.native(folder)
    rmSync(join(cwd, '.next'), { recursive: true, force: true })
    const built = run('node', ['node_modules/next/dist/bin/next', 'build'], {
      cwd,
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
    })
    if (!built.isOk) return { ...built, css: '', html: '' }
    const assets = join(cwd, '.next', 'static')
    const css = readdirSync(assets, { recursive: true })
      .filter((found) => found.endsWith('.css'))
      .map((found) => readFileSync(join(assets, found), 'utf8'))
      .join('')
    return { ...built, css, html: readFileSync(join(cwd, '.next/server/app/index.html'), 'utf8') }
  }
  const NO_VITE_MESSAGE = 'withUmber needs vite, which is not installed'
  for (const tool of ['npm', 'pnpm']) {
    const dependencies = {
      '@umber-style/react': tarballUrl('@umber-style/react'),
      '@umber-style/turbopack-next': tarballUrl('@umber-style/turbopack-next'),
      next: readVersion('turbopack-next', 'devDependencies', 'next'),
      react,
      'react-dom': versionOf('react-dom'),
    }
    // `turbopack-next` depends on `react` at a version that npm does not hold yet: pnpm takes the tarball.
    const app = prepare(tool, 'no-vite', dependencies, {
      '@umber-style/react': true,
    })
    check(app.installed.isOk, `${tool}: a Next.js app installs with no vite`)
    if (!app.installed.isOk) {
      console.error(app.installed.out)
      continue
    }
    mkdirSync(join(app.folder, 'app'))
    for (const name of ['app/setup.js', 'app/box.js', 'app/layout.jsx', 'app/page.jsx'])
      writeFileSync(join(app.folder, name), nextFiles[name])
    const bundlers = listBundlers(app.folder)
    check(
      bundlers.length === 0,
      `${tool}: with no vite, no folder of vite or rolldown is installed ${bundlers.join(', ')}`
    )
    console.log(`     ${tool}: installed with no vite: ${measureInstall(app.folder)} bytes`)
    writeFileSync(
      join(app.folder, 'load.cjs'),
      `const assert = require('node:assert/strict')
assert.equal(typeof require('@umber-style/turbopack-next/runtime').compiled, 'function')
import('@umber-style/turbopack-next/runtime').then((esm) => assert.equal(typeof esm.compiled, 'function'))
`
    )
    const loaded = run('node', ['load.cjs'], { cwd: app.folder })
    check(loaded.isOk, `${tool}: with no vite, /runtime loads with require and import`)
    if (!loaded.isOk) console.error(loaded.out)

    const config = join(app.folder, 'next.config.mjs')
    writeFileSync(config, 'export default { turbopack: { root: import.meta.dirname } }\n')
    const plain = buildNext(app.folder)
    check(
      plain.isOk && /class="smoke-box-root-\w+/.test(plain.html),
      `${tool}: with no vite, next build of an app that uses /runtime alone passes`
    )
    if (!plain.isOk) console.error(plain.out)

    writeFileSync(config, nextFiles['next.config.mjs'])
    const refused = buildNext(app.folder)
    check(
      !refused.isOk && refused.out.includes(NO_VITE_MESSAGE),
      `${tool}: with no vite, next build with withUmber stops and says to add vite`
    )
    if (refused.isOk || !refused.out.includes(NO_VITE_MESSAGE)) console.error(refused.out)
    writeFileSync(
      join(app.folder, 'refuse.cjs'),
      `const assert = require('node:assert/strict')
const { withUmber } = require('@umber-style/turbopack-next')
assert.rejects(
  () => withUmber({})('phase-production-build', { defaultConfig: {} }),
  (error) => error.message.includes('${NO_VITE_MESSAGE}') && error.cause.code === 'MODULE_NOT_FOUND'
).catch((error) => {
  console.error(error)
  process.exit(1)
})
`
    )
    const refusedCjs = run('node', ['refuse.cjs'], { cwd: app.folder })
    check(refusedCjs.isOk, `${tool}: with no vite, the CommonJS build says to add vite`)
    if (!refusedCjs.isOk) console.error(refusedCjs.out)

    const manifestFile = join(app.folder, 'package.json')
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
    manifest.dependencies.vite = readVersion('turbopack-next', 'devDependencies', 'vite')
    writeFileSync(manifestFile, JSON.stringify(manifest))
    const flags = tool === 'npm' ? ['--no-audit', '--no-fund'] : ['--no-frozen-lockfile']
    readOutput(
      run(tool, ['install', '--ignore-scripts', ...flags], { cwd: app.folder }),
      `${tool} install of vite`
    )
    const compiled = buildNext(app.folder)
    const [builtClass] = /smoke-box-root-\w+/.exec(compiled.css) ?? []
    check(
      builtClass !== undefined &&
        compiled.html.includes(`class="${builtClass}"`) &&
        !compiled.html.includes(`.${builtClass}{`),
      `${tool}: with vite added, next build compiles the app and writes the CSS file`
    )
    if (!compiled.isOk) console.error(compiled.out)
    console.log(`     ${tool}: installed with vite: ${measureInstall(app.folder)} bytes`)
  }
} finally {
  if (shouldKeep) console.log(`kept ${work}`)
  else rmSync(work, { recursive: true, force: true })
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed.`)
  process.exit(1)
}
console.log('\nThe packed packages work from outside the workspace.')
