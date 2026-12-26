import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { BUILDS } from './builds.mjs'

const next = createRequire(import.meta.url).resolve('next/dist/bin/next')

for (const name of Object.keys(BUILDS)) {
  execFileSync(process.execPath, [next, 'build'], {
    stdio: 'inherit',
    env: { ...process.env, UMBER_BUILD: name },
  })
}
