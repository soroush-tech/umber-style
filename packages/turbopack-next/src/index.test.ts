import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileApp, type CompileAppOptions } from '@umber-style/compiler/turbopack'
import type { NextConfig } from 'next'
import { type UmberOptions, withUmber } from './index'

vi.mock('@umber-style/compiler/turbopack', () => ({ compileApp: vi.fn() }))

const BUILD = 'phase-production-build'
const DEVELOPMENT = 'phase-development-server'
const COMPILED_BY = '__UMBER_STYLE_COMPILED_BY'

let root: string

/** The config that `withUmber(nextConfig)` gives in `phase`. */
async function read(
  nextConfig?: Parameters<typeof withUmber>[0],
  phase = BUILD,
  options?: UmberOptions
) {
  return withUmber(nextConfig, options)(phase, { defaultConfig: {} })
}

/** The options of the last compile. */
const readOptions = (): CompileAppOptions => vi.mocked(compileApp).mock.lastCall![0]

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'umber-next-'))
  mkdirSync(path.join(root, 'app'))
  writeFileSync(path.join(root, 'app/page.tsx'), '')
  vi.spyOn(process, 'cwd').mockReturnValue(root)
  vi.mocked(compileApp).mockImplementation(async ({ out }) => {
    mkdirSync(out, { recursive: true })
    return 'version-one'
  })
})

afterEach(() => {
  delete process.env[COMPILED_BY]
  vi.restoreAllMocks()
  vi.mocked(compileApp).mockReset()
  rmSync(root, { recursive: true, force: true })
})

describe('withUmber', () => {
  it('leaves the config of every other phase as it is, and compiles nothing', async () => {
    const config: NextConfig = { reactStrictMode: true }
    expect(await read(config, DEVELOPMENT)).toBe(config)
    expect(await read(undefined, DEVELOPMENT)).toEqual({})
    expect(compileApp).not.toHaveBeenCalled()
  })

  it('compiles the app for a build, and puts the loader on each kind of module', async () => {
    const config = await read({ reactStrictMode: true })
    const out = path.join(root, '.umber')
    expect(readOptions()).toMatchObject({
      root,
      out,
      entries: [{ file: path.join(root, 'app/page.tsx'), parents: [] }],
      binding: '@umber-style/react',
      runtime: '@umber-style/turbopack-next/runtime',
      define: {},
    })
    const rule = {
      condition: { all: [{ not: 'foreign' }, { content: /\bstyled\b|\bcompiled\b/ }] },
      loaders: [
        {
          loader: fileURLToPath(new URL('./loader.ts', import.meta.url)),
          options: { out, version: 'version-one' },
        },
      ],
    }
    expect(config).toEqual({
      reactStrictMode: true,
      turbopack: { rules: { '*.ts': [rule], '*.tsx': [rule], '*.js': [rule], '*.jsx': [rule] } },
    })
  })

  it('takes a config that is a function, and gives it the phase', async () => {
    const make = vi.fn(async () => ({ reactStrictMode: true }))
    expect(await read(make)).toHaveProperty('reactStrictMode', true)
    expect(await read(make, DEVELOPMENT)).toEqual({ reactStrictMode: true })
    expect(make).toHaveBeenLastCalledWith(DEVELOPMENT, { defaultConfig: {} })
  })

  it('keeps the rules of the app, also those of the same kind of module', async () => {
    const svg = { loaders: ['svg-loader'], as: '*.js' }
    const one = { loaders: ['one'] }
    const two = { loaders: ['two'] }
    const { turbopack } = await read({
      turbopack: { root, rules: { '*.svg': svg, '*.ts': one, '*.tsx': [one, two] } },
    })
    expect(turbopack?.root).toBe(root)
    expect(turbopack?.rules?.['*.svg']).toBe(svg)
    const ours = expect.objectContaining({ condition: expect.anything() })
    expect(turbopack?.rules?.['*.ts']).toEqual([one, ours])
    expect(turbopack?.rules?.['*.tsx']).toEqual([one, two, ours])
  })

  it('gives the modules that run in the build what env and pageExtensions of the config say', async () => {
    writeFileSync(path.join(root, 'app/page.full.tsx'), '')
    await read({ env: { SHADE: 'tomato' }, pageExtensions: ['full.tsx'] })
    expect(readOptions().define).toEqual({ 'process.env.SHADE': '"tomato"' })
    expect(readOptions().entries.map(({ file }) => path.basename(file))).toEqual(['page.full.tsx'])
  })

  it('gives the compile the installed packages that the options name', async () => {
    await read({}, BUILD, { packages: ['@lib/*'] })
    expect(readOptions().packages).toEqual(['@lib/*'])
  })

  it('says what stays at run time on the console, under its name', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    await read()
    readOptions().warn('a warning')
    readOptions().info('a line')
    expect(warn).toHaveBeenCalledWith('[umber-style:next] a warning')
    expect(info).toHaveBeenCalledWith('[umber-style:next] a line')
  })

  it('compiles once for a build: not at a second read, nor in a process that this one started', async () => {
    await read()
    expect(await read()).toHaveProperty('turbopack')
    process.env[COMPILED_BY] = `${process.ppid} ${root}`
    const inChild = await read()
    expect(JSON.stringify(inChild)).toContain('"version":"version-one"')
    expect(compileApp).toHaveBeenCalledTimes(1)
  })

  it('compiles again for another app, and for a process that another one compiled for', async () => {
    await read()
    process.env[COMPILED_BY] = `${process.pid} ${path.join(root, 'other')}`
    await read()
    process.env[COMPILED_BY] = `0 ${root}`
    await read()
    expect(compileApp).toHaveBeenCalledTimes(3)
  })

  it('fails with the build when the app cannot be compiled, and tries again at the next read', async () => {
    vi.mocked(compileApp).mockRejectedValueOnce(new Error('no setup module'))
    await expect(read()).rejects.toThrow('no setup module')
    await read()
    expect(compileApp).toHaveBeenCalledTimes(2)
  })

  describe('without the step before the build', () => {
    // `doMock` stays for the file: the next import of the step gets the spy again.
    afterEach(() => vi.doMock('@umber-style/compiler/turbopack', () => ({ compileApp })))

    /** Reads the config of a build in which the import of the step before it fails with `error`. */
    async function readWithFailedImport(error: Error, phase = BUILD) {
      vi.resetModules()
      vi.doMock('@umber-style/compiler/turbopack', () => ({
        get compileApp(): never {
          throw error
        },
      }))
      const fresh = await import('./index')
      return fresh.withUmber()(phase, { defaultConfig: {} })
    }

    const createError = (code: string, message: string) =>
      Object.assign(new Error(message), { code })

    it.each([
      [
        'import',
        'ERR_MODULE_NOT_FOUND',
        "Cannot find package 'vite' imported from /app/dist/x.mjs",
      ],
      [
        'require',
        'MODULE_NOT_FOUND',
        "Cannot find module 'vite'\nRequire stack:\n- /app/dist/x.cjs",
      ],
    ])('names vite when the %s of it finds no package', async (_form, code, message) => {
      const error = createError(code, message)
      await expect(readWithFailedImport(error)).rejects.toMatchObject({
        message:
          '[umber-style:next] withUmber needs vite, which is not installed: add it to the dependencies of the app, as in npm install vite.',
        cause: error,
      })
    })

    it.each([
      [
        'ERR_MODULE_NOT_FOUND',
        "Cannot find package 'rolldown' imported from /app/node_modules/vite/x",
      ],
      ['MODULE_NOT_FOUND', "Cannot find module 'vite/module-runner'\nRequire stack:\n- /app/x.cjs"],
      ['ERR_PACKAGE_PATH_NOT_EXPORTED', "Cannot find package 'vite'"],
    ])('passes another failure of the import on as it is: %s, %s', async (code, message) => {
      const error = createError(code, message)
      await expect(readWithFailedImport(error)).rejects.toBe(error)
    })

    it('needs no vite outside a build', async () => {
      const error = createError('ERR_MODULE_NOT_FOUND', "Cannot find package 'vite'")
      expect(await readWithFailedImport(error, DEVELOPMENT)).toEqual({})
    })
  })
})
