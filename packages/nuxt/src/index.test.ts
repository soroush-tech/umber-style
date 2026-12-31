import { fileURLToPath } from 'node:url'
import type { Definition } from './vitest.kit'
import { createNuxt, kit } from './vitest.kit'
import umberDefault, { umberModule } from './index'

vi.mock('@nuxt/kit', async () => (await import('./vitest.kit')).kit)

const umber = vi.fn((_options: { packages: readonly string[] }) => ({ name: 'umber-style:vue' }))
let isInstalled = true
vi.mock('@umber-style/vite-vue', () => ({
  get umber() {
    if (!isInstalled) throw new Error('Cannot find package')
    return umber
  },
}))

/** A file that is there, for the option `setup`. */
const SETUP = fileURLToPath(new URL('vitest.setup.ts', import.meta.url))
const log = { info: vi.fn() }
const { setup, defaults, meta } = umberModule as unknown as Definition

beforeEach(() => {
  vi.clearAllMocks()
  isInstalled = true
  kit.resolvePath.mockResolvedValue(SETUP)
  kit.useLogger.mockReturnValue(log)
})

const plugins = () => kit.addPlugin.mock.calls.map(([path]) => path)

it('is the default export, with the key umber and nothing on by default', () => {
  expect(umberDefault).toBe(umberModule)
  expect(meta).toEqual({ name: '@umber-style/nuxt', configKey: 'umber' })
  expect(defaults).toEqual({ themeScript: false, compile: false })
})

it('loads the set-up file first, and adds the styles, the nonce and the composable', async () => {
  const nuxt = createNuxt()
  await setup({ setup: '~/umber.ts', ...defaults }, nuxt)

  expect(kit.resolvePath).toHaveBeenCalledWith('~/umber.ts')
  expect(nuxt.options.alias).toEqual({ '#umber/setup': SETUP })
  expect(nuxt.options.build.transpile).toEqual(['/module/runtime'])
  // The first one is put before the plugins there are, the others after.
  expect(kit.addPlugin.mock.calls).toEqual([
    ['/module/runtime/setup'],
    ['/module/runtime/page.server', { append: true }],
    ['/module/runtime/nonce', { append: true }],
    ['/module/runtime/choices', { append: true }],
  ])
  expect(kit.addImports).toHaveBeenCalledWith({
    name: 'useThemeChoices',
    from: '/module/runtime/composables',
  })
  expect(kit.addTemplate).not.toHaveBeenCalled()
  expect(kit.addVitePlugin).not.toHaveBeenCalled()
  expect(nuxt.options.features.inlineStyles).toBe(true)
  expect(log.info).not.toHaveBeenCalled()
})

it.each([undefined, ''])('throws with no setup (%s)', async (file) => {
  await expect(setup({ setup: file }, createNuxt())).rejects.toThrow(
    '@umber-style/nuxt: the option umber.setup is missing'
  )
})

it.each([`${SETUP}.gone`, fileURLToPath(new URL('runtime', import.meta.url))])(
  'throws when setup names no file (%s)',
  async (path) => {
    kit.resolvePath.mockResolvedValue(path)
    await expect(setup({ setup: '~/gone' }, createNuxt())).rejects.toThrow(
      `@umber-style/nuxt: the option umber.setup names "~/gone", and there is no file ${path}.`
    )
  }
)

it('writes the options of themeScript for the plugin of the theme', async () => {
  const themeScript = { names: ['light', 'dark'], defaultTheme: 'dark' }
  await setup({ setup: 'umber.ts', themeScript }, createNuxt())

  const [[template]] = kit.addTemplate.mock.calls
  expect(template.filename).toBe('umber-options.mjs')
  expect(template.getContents()).toBe(
    'export const themeScript = {"names":["light","dark"],"defaultTheme":"dark"}'
  )
  expect(plugins()).toContain('/module/runtime/theme.server')
})

it('turns streaming off, also when a later module turns it on, and says so each time', async () => {
  const nuxt = createNuxt({ isStreaming: true })
  await setup({ setup: 'umber.ts' }, nuxt)
  expect(nuxt.options.experimental.ssrStreaming.enabled).toBe(false)
  nuxt.finishModules()
  expect(log.info).toHaveBeenCalledTimes(1)
  expect(log.info).toHaveBeenCalledWith(expect.stringContaining('ssrStreaming is turned off'))

  nuxt.options.experimental.ssrStreaming.enabled = true
  nuxt.finishModules()
  expect(nuxt.options.experimental.ssrStreaming.enabled).toBe(false)
  expect(log.info).toHaveBeenCalledTimes(2)
})

it.each([
  [true, []],
  [{}, []],
  [{ packages: ['@acme/ui'] }, ['@acme/ui']],
])('adds the compile step with compile %j', async (compile, packages) => {
  const nuxt = createNuxt()
  await setup({ setup: 'umber.ts', compile }, nuxt)

  expect(umber).toHaveBeenCalledWith({ packages: ['nuxt', '@umber-style/nuxt', ...packages] })
  expect(kit.addVitePlugin.mock.calls.map(([plugin]) => plugin.name)).toEqual([
    'umber-style:vue',
    'umber-style:left-out',
  ])
  expect(plugins()).toContain('/module/runtime/leftOut.server')
  expect(nuxt.options.features.inlineStyles).toBe(false)
  expect(log.info).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining('features.inlineStyles is turned off')
  )
})

it('says nothing about inline styles that are off already', async () => {
  await setup({ setup: 'umber.ts', compile: true }, createNuxt({ inlineStyles: false }))
  expect(log.info).not.toHaveBeenCalled()
})

it('throws when compile is on and its packages are not installed', async () => {
  isInstalled = false
  await expect(setup({ setup: 'umber.ts', compile: true }, createNuxt())).rejects.toThrow(
    '@umber-style/nuxt: the option umber.compile needs the packages @umber-style/vite-vue and vite'
  )
  expect(kit.addVitePlugin).not.toHaveBeenCalled()
})
