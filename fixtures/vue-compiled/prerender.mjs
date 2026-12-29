import { readFile, writeFile } from 'node:fs/promises'

// Renders the app into `prerendered.html`, beside the `index.html` of the build named by the argument.
// This page leaves out the styles of the CSS files that it links, and the one of `server.mjs` sends them, as a
// server does that calls nothing.
process.env.NODE_ENV = 'production'

const [, , name] = process.argv
const { fillPage, leaveOut } = await import(`./dist/${name}/server/entry-server.js`)
const client = `./dist/${name}/client`
const template = await readFile(`${client}/index.html`, 'utf8')
if (name === 'compiled') {
  const styles = JSON.parse(await readFile(`${client}/.vite/umber.json`, 'utf8'))
  const files = [...template.matchAll(/href="\/(assets\/[^"]+\.css)"/g)].map(([, file]) => file)
  leaveOut(styles, files)
}
await writeFile(`${client}/prerendered.html`, await fillPage(template))
