import { existsSync, statSync } from 'node:fs'
import {
  addImports,
  addPlugin,
  addTemplate,
  addVitePlugin,
  createResolver,
  defineNuxtModule,
  resolvePath,
  useLogger,
} from '@nuxt/kit'
import type { ThemeScriptOptions } from '@umber-style/core'
import type { Nuxt, NuxtModule } from 'nuxt/schema'
import { createLeftOut } from './leftOut'

/** The options of the module, under the key `umber` of the Nuxt config. */
export interface ModuleOptions {
  /** The file of the app that calls `configure()`, such as `~/umber.ts`. It has to be given. */
  setup?: string
  /**
   * The options of `themeScript`: the module writes the script of the theme and the attributes of `<html>`
   * into each page, with the choices of the theme cookies. Default `false`: it writes neither.
   */
  themeScript?: ThemeScriptOptions | false
  /**
   * Adds `umber()` of `@umber-style/vite-vue`, which the app has to install, with what its `leaveOut` needs,
   * and turns `features.inlineStyles` off. `packages` is the option of `umber()`. Default `false`.
   */
  compile?: boolean | { packages?: readonly string[] }
}

export type { ThemeScriptOptions }

const NAME = '@umber-style/nuxt'

/** The packages that hold the entry of a Nuxt build and the file that imports the set-up file. */
const OWN_PACKAGES = ['nuxt', NAME]

/** The set-up file of the app, checked: throws when the option is missing or names no file. */
async function readSetupFile(setup: string | undefined): Promise<string> {
  if (!setup) {
    throw new Error(
      `${NAME}: the option umber.setup is missing. Name the file of the app that calls configure(), as in umber: { setup: '~/umber.ts' }.`
    )
  }
  const file = await resolvePath(setup)
  if (!existsSync(file) || !statSync(file).isFile()) {
    throw new Error(
      `${NAME}: the option umber.setup names "${setup}", and there is no file ${file}.`
    )
  }
  return file
}

/** `umber` of the compiler package, which only an app with `compile` installs. */
async function loadCompiler() {
  try {
    return (await import('@umber-style/vite-vue')).umber
  } catch (error) {
    throw new Error(
      `${NAME}: the option umber.compile needs the packages @umber-style/vite-vue and vite. Add both to the app.`,
      { cause: error }
    )
  }
}

/** A streamed page has no styles in its first HTML: Nuxt sends its head before the app renders. */
function turnStreamingOff(nuxt: Nuxt): void {
  const streaming = nuxt.options.experimental.ssrStreaming
  if (!streaming.enabled) return
  streaming.enabled = false
  useLogger(NAME).info(
    'experimental.ssrStreaming is turned off: a streamed page has no styles in its first HTML.'
  )
}

/** With inline styles on, the build fails once `umber()` has resolved the config a second time. */
function turnInlineStylesOff(nuxt: Nuxt): void {
  if (nuxt.options.features.inlineStyles === false) return
  nuxt.options.features.inlineStyles = false
  useLogger(NAME).info(
    'features.inlineStyles is turned off: the static CSS files (the option compile) do not build with it.'
  )
}

/** Adds `umber()`, and what gives the server the data that `leaveOut` takes. */
async function addCompiler(
  nuxt: Nuxt,
  runtime: string,
  packages: readonly string[]
): Promise<void> {
  const umber = await loadCompiler()
  addVitePlugin(umber({ packages: [...OWN_PACKAGES, ...packages] }))
  addVitePlugin(createLeftOut())
  addPlugin(`${runtime}/leftOut.server`, { append: true })
  turnInlineStylesOff(nuxt)
}

/** The Nuxt module. Also the default export of the package, which Nuxt loads by its name. */
const umberModule: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: { name: NAME, configKey: 'umber' },
  defaults: { themeScript: false, compile: false },
  async setup({ setup, themeScript, compile }, nuxt) {
    nuxt.options.alias['#umber/setup'] = await readSetupFile(setup)
    // With forward slashes on every system, as the paths are written into the code of the app.
    const runtime = createResolver(import.meta.url).resolve('runtime')
    nuxt.options.build.transpile.push(runtime)

    // Now, as the head module of Nuxt reads it in its own set-up, and once more after every module.
    turnStreamingOff(nuxt)
    nuxt.hook('modules:done', () => turnStreamingOff(nuxt))

    // The set-up file goes first; the others need it.
    addPlugin(`${runtime}/setup`)
    addPlugin(`${runtime}/page.server`, { append: true })
    addPlugin(`${runtime}/nonce`, { append: true })
    addPlugin(`${runtime}/choices`, { append: true })
    addImports({ name: 'useThemeChoices', from: `${runtime}/composables` })

    if (themeScript) {
      addTemplate({
        filename: 'umber-options.mjs',
        getContents: () => `export const themeScript = ${JSON.stringify(themeScript)}`,
      })
      addPlugin(`${runtime}/theme.server`, { append: true })
    }

    if (compile) {
      await addCompiler(nuxt, runtime, typeof compile === 'object' ? (compile.packages ?? []) : [])
    }
  },
})

export { umberModule }
export default umberModule
