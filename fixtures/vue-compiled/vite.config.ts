import { umber } from '@umber-style/vite-vue'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// One source, built twice for the tests to compare: with the plugin, and with `--mode plain` without it. Each
// time for the browser and for the server (`build.mjs`).
export default defineConfig(({ mode, isSsrBuild }) => {
  const isPlain = mode === 'plain'
  return {
    plugins: [vue(), ...(isPlain ? [] : [umber()])],
    // The packages of the workspace are their sources, which Node does not load.
    ssr: { noExternal: [/^@umber-style\//] },
    build: {
      outDir: `dist/${isPlain ? 'plain' : 'compiled'}/${isSsrBuild ? 'server' : 'client'}`,
      manifest: true,
      ...(isSsrBuild ? {} : { rolldownOptions: { input: ['index.html', 'browser.html'] } }),
    },
  }
})
