import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILDS } from './builds.mjs'

// Serves each build on its port: a static export as files, the others from a process of their own.
const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }

/** The files of `dist/<name>` that may hold what `pathname` asks for, as a static host looks for them. */
function listFiles(name, pathname) {
  const file = pathname === '/' ? '/index.html' : pathname
  // Next.js names the data of a segment `__next.group.other.__PAGE__.txt`, and the browser asks for that. On
  // Windows (16.5.3) it writes folders for the dots after the first segment.
  const written = file.replace(/(?<=\/__next\.)[^/]+(?=\.txt$)/, (segments) =>
    segments.replaceAll('.', '/')
  )
  const dist = fileURLToPath(new URL(`dist/${name}`, import.meta.url))
  return [file, `${file}.html`, written].map((path) => join(dist, normalize(path)))
}

function serveExport(name, port) {
  createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    for (const file of listFiles(name, pathname)) {
      const body = await readFile(file).catch(() => undefined)
      if (body === undefined) continue
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(body)
      return
    }
    response.writeHead(404).end('Not found')
  }).listen(port)
}

const servers = []
for (const [name, port] of Object.entries(BUILDS)) {
  if (name.startsWith('export-')) {
    serveExport(name, port)
    continue
  }
  servers.push(
    spawn(process.execPath, [next, 'start', '--port', String(port)], {
      stdio: 'inherit',
      env: { ...process.env, UMBER_BUILD: name },
    })
  )
}
const stop = () => {
  servers.forEach((server) => server.kill())
  process.exit()
}
process.on('SIGINT', stop).on('SIGTERM', stop)
process.on('exit', () => servers.forEach((server) => server.kill()))
