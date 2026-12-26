import { readFile, writeFile } from 'node:fs/promises'

// Renders the app into `prerendered.html`, beside the `index.html` of the build named by the argument.
process.env.NODE_ENV = 'production'

const [, , name] = process.argv
const { fillPage } = await import(`./dist/${name}/server/entry-server.js`)
const client = `./dist/${name}/client`
const template = await readFile(`${client}/index.html`, 'utf8')
await writeFile(`${client}/prerendered.html`, await fillPage(template))
