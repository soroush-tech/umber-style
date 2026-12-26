import react from '@vitejs/plugin-react'
import { umber } from '@umber-style/vite-react'
import { defineConfig } from 'vite'

// One source, built twice for the tests to compare: with the plugin at `/`, and with `--mode plain` without
// it at `/plain/`, in the same folder, so that one server has both.
export default defineConfig(({ mode }) =>
  mode === 'plain'
    ? { plugins: [react()], base: '/plain/', build: { outDir: 'dist/plain' } }
    : { plugins: [react(), umber({ setup: 'src/setup.ts' })] }
)
