import { execSync } from 'node:child_process'

// Builds the app for the browser and for the server, with the plugin and without it, and prerenders one page
// of each build, in a process of its own: a process has one configuration of the engine.
const run = (command) => execSync(command, { stdio: 'inherit' })

for (const [mode, name] of [
  ['production', 'compiled'],
  ['plain', 'plain'],
]) {
  const build = `vite build --configLoader runner --mode ${mode}`
  run(build)
  run(`${build} --ssr src/entry-server.tsx`)
  run(`node prerender.mjs ${name}`)
}
