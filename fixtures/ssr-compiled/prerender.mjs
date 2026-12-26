import { readFile, writeFile } from 'node:fs/promises'

// Puts the markup of the app into the `index.html` of the build named by the argument.
process.env.NODE_ENV = 'production'

const [, , name] = process.argv
const { prerenderApp } = await import(`./dist/${name}/server/entry-server.js`)
const html = await prerenderApp()
const page = `./dist/${name}/client/index.html`
const template = await readFile(page, 'utf8')
// Vite put the CSS links in the head, so they are in front of the style elements, which stand at the start of
// the markup. The build without the plugin is what the tests compare with, and there they go to the end of the
// head: the engine alone writes into the head, so in the body the base of the server comes after a props class
// that the browser makes later, and wins.
const [styles] = /^(<style[^>]*>[^<]*<\/style>)*/.exec(html)
const [head, markup] = name === 'plain' ? [styles, html.slice(styles.length)] : ['', html]
await writeFile(
  page,
  template.replace('</head>', () => `${head}</head>`).replace('<!--app-->', () => markup)
)
