import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

// The app with the compile step and the theme script, then without them.
const nuxt = join(
  dirname(createRequire(import.meta.url).resolve('nuxt/package.json')),
  'bin/nuxt.mjs'
)

for (const env of [process.env, { ...process.env, UMBER_PLAIN: '1' }]) {
  const { status } = spawnSync(process.execPath, [nuxt, 'build'], { stdio: 'inherit', env })
  if (status !== 0) process.exit(status ?? 1)
}
