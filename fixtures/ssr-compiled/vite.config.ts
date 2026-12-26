import react from '@vitejs/plugin-react'
import { umber } from '@umber-style/vite-react'
import { defineConfig } from 'vite'

// One source, built twice for the tests to compare: with the plugin, and with `--mode plain` without it. Each
// time for the browser and for the server (`build.mjs`).
export default defineConfig(({ mode, isSsrBuild }) => {
  const isPlain = mode === 'plain'
  return {
    plugins: [react(), ...(isPlain ? [] : [umber({ setup: 'src/setup.ts' })])],
    // The packages of the workspace are their sources, which Node does not load.
    ssr: { noExternal: [/^@umber-style\//] },
    build: {
      outDir: `dist/${isPlain ? 'plain' : 'compiled'}/${isSsrBuild ? 'server' : 'client'}`,
      manifest: true,
      ...(isSsrBuild
        ? {}
        : { rolldownOptions: { input: ['index.html', 'src/entry-streamed.tsx'] } }),
    },
  }
})
