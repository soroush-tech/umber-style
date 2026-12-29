import { fork } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

// Serves `/browser`, `/prerendered` and `/server` of the build with the plugin on port 4112, and those of the
// build without it on port 4113, from a process of its own: a process has one configuration of the engine.
process.env.NODE_ENV = 'production'

const [, , name = 'compiled'] = process.argv
const isMain = name === 'compiled'
if (isMain) fork(fileURLToPath(import.meta.url), ['plain'])
else process.on('disconnect', () => process.exit())

const dist = fileURLToPath(new URL('dist', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }
const PAGES = { '/browser': 'browser.html', '/prerendered': 'prerendered.html' }

const client = join(dist, name, 'client')
const template = await readFile(join(client, 'index.html'), 'utf8')
const { fillPage } = await import(`./dist/${name}/server/entry-server.js`)

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost')
  try {
    if (pathname === '/server') {
      response.writeHead(200, { 'content-type': TYPES['.html'] }).end(await fillPage(template))
      return
    }
    const file = join(client, PAGES[pathname] ?? normalize(pathname))
    const body = await readFile(file)
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(body)
  } catch {
    response.writeHead(404).end('Not found')
  }
}).listen(isMain ? 4112 : 4113)
