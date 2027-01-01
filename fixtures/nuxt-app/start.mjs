import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Serves the build with the compile step on port 4120, and the one without it on port 4121, from a process of
// its own: a process has one configuration of the engine.
process.env.NODE_ENV = 'production'

const [, , name = 'compiled'] = process.argv
const isMain = name === 'compiled'
if (isMain) fork(fileURLToPath(import.meta.url), ['plain'])
else process.on('disconnect', () => process.exit())

process.env.NITRO_PORT = isMain ? '4120' : '4121'
await import(isMain ? './.output/server/index.mjs' : './.output-plain/server/index.mjs')
