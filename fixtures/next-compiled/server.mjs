import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { BUILDS } from './builds.mjs'

// Serves each build on its port, from a process of its own.
const next = createRequire(import.meta.url).resolve('next/dist/bin/next')

const servers = Object.entries(BUILDS).map(([name, port]) =>
  spawn(process.execPath, [next, 'start', '--port', String(port)], {
    stdio: 'inherit',
    env: { ...process.env, UMBER_BUILD: name },
  })
)
const stop = () => servers.forEach((server) => server.kill())
process.on('SIGINT', stop).on('SIGTERM', stop).on('exit', stop)
