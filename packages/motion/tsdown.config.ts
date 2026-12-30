import { defineConfig } from 'tsdown'

// `react` is the entry of the hooks for React, which start with 'use client'. The directive stays at the top
// of the file an entry makes (the smoke test of the packed tarballs checks it), and the shared code the
// entries import is a chunk of its own, so the build's warning that bundling may drop a directive does not
// apply to an entry.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    react: 'src/react.ts',
    // The root entry of server components, and the client component it renders: a file of its own, so
    // that its 'use client' directive stays with its code.
    'index.server': 'src/index.server.ts',
    InViewStarter: 'src/InViewStarter.ts',
    vue: 'src/vue.ts',
    'react-native': 'src/react-native.ts',
    'react-hybrid': 'src/react-hybrid.ts',
    'react-hybrid-native': 'src/react-hybrid-native.ts',
    'react-hybrid.types': 'src/react-hybrid.types.ts',
    // The layout hook alone: neither reaches the animation library.
    'react-native-layout': 'src/nativeLayout.ts',
    'react-hybrid-layout': 'src/react-hybrid-layout.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // Shared code keeps its own export names, as in the core: a renamed re-export makes Turbopack add a
  // module per imported name (#84).
  outputOptions: { minifyInternalExports: false },
  inputOptions: {
    onLog(level, log, handler) {
      if (log.code !== 'MODULE_LEVEL_DIRECTIVE') handler(level, log)
    },
  },
})
