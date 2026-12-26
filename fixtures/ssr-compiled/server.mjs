import { fork } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

// Serves `/prerendered` and `/streamed` of the build with the plugin on port 4110, and those of the build
// without it on port 4111, from a process of its own: a process has one configuration of the engine.
// `/streamed?delay=<ms>` holds one boundary back for that time.
process.env.NODE_ENV = 'production'

const [, , name = 'compiled'] = process.argv
const isMain = name === 'compiled'
if (isMain) fork(fileURLToPath(import.meta.url), ['plain'])
else process.on('disconnect', () => process.exit())

const dist = fileURLToPath(new URL('dist', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }

const client = join(dist, name, 'client')
const manifest = JSON.parse(await readFile(join(client, '.vite/manifest.json'), 'utf8'))
const { leaveOut, streamApp } = await import(`./dist/${name}/server/entry-server.js`)

/** The files that the chunk of `entry` needs in the page: its script, and the CSS of what it imports. */
function readAssets(entry) {
  const names = new Set([entry])
  const css = new Set()
  // A set also gives what is added to it while it is read.
  for (const chunk of names) {
    for (const imported of manifest[chunk].imports ?? []) names.add(imported)
    for (const file of manifest[chunk].css ?? []) css.add(`/${file}`)
  }
  return { script: `/${manifest[entry].file}`, css: [...css] }
}

const assets = readAssets('src/entry-streamed.tsx')
if (isMain) {
  const styles = JSON.parse(await readFile(join(client, '.vite/umber.json'), 'utf8'))
  leaveOut(
    styles,
    assets.css.map((href) => href.slice(1))
  )
}

createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url, 'http://localhost')
  if (pathname === '/streamed') {
    response.writeHead(200, { 'content-type': TYPES['.html'] })
    streamApp(assets, Number(searchParams.get('delay') ?? 50)).pipe(response)
    return
  }
  try {
    const file = join(client, pathname === '/prerendered' ? 'index.html' : normalize(pathname))
    const body = await readFile(file)
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(body)
  } catch {
    response.writeHead(404).end('Not found')
  }
}).listen(isMain ? 4110 : 4111)
