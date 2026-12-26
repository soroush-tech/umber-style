import { RuleTester } from 'eslint'
import { DOCS_URL } from '../createRule'
import { configureInOwnFile } from './configureInOwnFile'

const tester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
})

const runtime = "import { compiled } from '@umber-style/vite-react/runtime'\n"
const client = "import { createRoot, hydrateRoot } from 'react-dom/client'\n"
const configure = 'configure({ plugins: [compiled()] })\n'
const report = { messageId: 'ownFile' }
const vueRuntime = "import { compiled } from '@umber-style/vite-vue/runtime'\n"
const nextRuntime = "import { compiled } from '@umber-style/turbopack-next/runtime'\n"
const vue = "import { createApp, createSSRApp } from 'vue'\n"

tester.run('configure-in-own-file', configureInOwnFile, {
  valid: [
    // only one of the two
    `${runtime}${configure}`,
    `${client}createRoot(root).render(<App />)\nhydrateRoot(root, <App />)`,
    // configure without compiled()
    `${client}configure({ prefix: 'app' })\ncreateRoot(root)`,
    // imported and not called
    `${runtime}${client}configure({ plugins: [compiled] })\ncreateRoot(root)`,
    `${runtime}${client}${configure}mount(createRoot, hydrateRoot)`,
    // compiled of another package, or another export of the runtime
    `import { compiled } from 'other'\n${client}${configure}createRoot(root)`,
    `import { withPlan } from '@umber-style/vite-react/runtime'\n${client}withPlan()\ncreateRoot(root)`,
    // local functions of the same names
    `${client}function compiled() {}\ncompiled()\ncreateRoot(root)`,
    `${runtime}function createRoot() {}\nfunction hydrateRoot() {}\n${configure}createRoot()\nhydrateRoot()`,
    `${runtime}${client}${configure}function mount(createRoot) { createRoot() }`,
    // the functions of another package, another export and another kind of read
    `${runtime}import { createRoot } from 'other'\n${configure}createRoot(root)`,
    `${runtime}import * as Client from 'other'\n${configure}Client.createRoot(root)`,
    `${runtime}import { version } from 'react-dom/client'\n${configure}version()`,
    `${runtime}import * as Client from 'react-dom/client'\n${configure}Client.other()\nClient['createRoot'](root)\nClient()`,
    `${runtime}${client}${configure}createRoot.call(null, root)\nmake().createRoot(root)`,
    // a Vue app that is made and not mounted, and a `mount` of something else
    `${vueRuntime}${vue}${configure}export const app = createSSRApp(App)`,
    `${vueRuntime}${vue}${configure}wrapper.mount('#root')\nthis.app.mount('#root')\nmake().mount('#root')\nlet app\napp.mount('#root')`,
    `${vueRuntime}${vue}${configure}const app = other()\napp.mount('#root')\ncreateApp(App)['mount']('#root')`,
    `${vueRuntime}import { createApp } from 'other'\n${configure}createApp(App).mount('#root')`,
    `${vueRuntime}function mount(app) { app.mount('#root') }\n${configure}`,
  ],
  invalid: [
    {
      name: 'createRoot, reported at compiled()',
      code: `${runtime}${client}${configure}createRoot(root).render(<App />)`,
      errors: [{ ...report, line: 3, column: 23 }],
    },
    {
      name: 'hydrateRoot, with the root first in the file',
      code: `${client}${runtime}hydrateRoot(root, <App />)\n${configure}`,
      errors: [{ ...report, line: 4 }],
    },
    {
      name: 'once for a file with several calls of each',
      code: `${runtime}${client}compiled()\ncompiled()\ncreateRoot(a)\nhydrateRoot(b, <App />)`,
      errors: [{ ...report, line: 3 }],
    },
    {
      name: 'renamed imports',
      code: `import { compiled as c } from '@umber-style/vite-react/runtime'\nimport { createRoot as mount } from 'react-dom/client'\nc()\nmount(root)`,
      errors: [report],
    },
    {
      name: 'namespace imports',
      code: `import * as Runtime from '@umber-style/vite-react/runtime'\nimport * as Client from 'react-dom/client'\nRuntime.compiled()\nClient.hydrateRoot(root, <App />)`,
      errors: [report],
    },
    {
      name: 'a default import of react-dom/client',
      code: `${runtime}import ReactDOM from 'react-dom/client'\n${configure}ReactDOM.createRoot(root)`,
      errors: [report],
    },
    {
      name: 'the run time of the Next.js build',
      code: `${nextRuntime}${client}${configure}createRoot(root)`,
      errors: [report],
    },
    {
      name: 'a Vue app, mounted at once',
      code: `${vueRuntime}${vue}${configure}createApp(App).mount('#root')`,
      errors: [{ ...report, line: 3 }],
    },
    {
      name: 'a Vue app of a server page, with plugins, in a variable',
      code: `${vueRuntime}${vue}${configure}const app = createSSRApp(App).use(router)\napp.mount('#root')`,
      errors: [report],
    },
    {
      name: 'a namespace import of vue',
      code: `${vueRuntime}import * as Vue from 'vue'\n${configure}Vue.createApp(App).mount('#root')`,
      errors: [report],
    },
    {
      name: 'calls inside functions',
      code: `${runtime}${client}export function setup() { ${configure} }\nfunction mount() { createRoot(root) }`,
      errors: [report],
    },
  ],
})

it('links the rule to its section of the docs', () => {
  expect(configureInOwnFile.meta?.docs?.url).toBe(`${DOCS_URL}#configure-in-own-file`)
})
