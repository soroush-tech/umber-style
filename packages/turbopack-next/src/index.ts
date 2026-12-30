import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { NextConfig } from 'next'
import { findEntries } from './findEntries'

/** A config of Next.js in the form of a function: what `withUmber` returns. */
export type ConfigFunction = (
  phase: string,
  context: { defaultConfig: NextConfig }
) => NextConfig | Promise<NextConfig>

/** The options of `withUmber`. */
export interface UmberOptions {
  /**
   * The installed packages that `compiled` or `configure` of the app come through: names, or patterns such as
   * `@scope/*`. Not needed when the app imports both from UmberStyle itself. The components of these packages
   * are not compiled.
   */
  packages?: readonly string[]
}

type Rule = NonNullable<NonNullable<NextConfig['turbopack']>['rules']>[string]

/** The phase of `next build`: `PHASE_PRODUCTION_BUILD` of `next/constants`. */
const BUILD_PHASE = 'phase-production-build'

/** The folder that the step before the build writes, in the folder of the project. It ignores itself. */
const OUT = '.umber'

/** The file of the loader. An app that has this package only through a component library cannot resolve its name. */
const LOADER = createRequire(import.meta.url).resolve('@umber-style/turbopack-next/loader')

/** The variable of the environment that holds the process which compiled the app, and the app. */
const COMPILED_BY = '__UMBER_STYLE_COMPILED_BY'

/** What Node says when `vite` itself is not there, to an `import` and to a `require`; not a subpath of it. */
const NO_VITE = /^Cannot find (?:package|module) 'vite'/

/** The step before the build, which imports `vite`: an optional peer, so an app may not have it. */
async function loadCompiler(): Promise<
  typeof import('@umber-style/compiler/turbopack').compileApp
> {
  try {
    const { compileApp } = await import('@umber-style/compiler/turbopack')
    return compileApp
  } catch (error) {
    const { code, message } = error as NodeJS.ErrnoException
    const isNotFound = code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND'
    if (!isNotFound || !NO_VITE.test(message)) throw error
    throw new Error(
      '[umber-style:next] withUmber needs vite, which is not installed: add it to the dependencies of the app, as in npm install vite.',
      { cause: error }
    )
  }
}

/** Compiles the app in `root`, once for a build, and gives the version of what is in `out`. */
async function compile(
  root: string,
  out: string,
  { env = {}, pageExtensions }: NextConfig,
  { packages }: UmberOptions
): Promise<string> {
  const versionFile = path.join(out, 'version')
  // Next.js reads the config more than once in a build, also in the processes that it starts, which have the
  // environment of this one.
  if ([process.pid, process.ppid].some((id) => process.env[COMPILED_BY] === `${id} ${root}`)) {
    return readFileSync(versionFile, 'utf8')
  }
  const compileApp = await loadCompiler()
  const define = Object.entries(env).map(([name, value]) => [
    `process.env.${name}`,
    JSON.stringify(value),
  ])
  const version = await compileApp({
    root,
    out,
    entries: findEntries(root, pageExtensions),
    binding: '@umber-style/react',
    runtime: '@umber-style/turbopack-next/runtime',
    packages,
    define: Object.fromEntries(define),
    warn: (message) => console.warn(`[umber-style:next] ${message}`),
    info: (message) => console.info(`[umber-style:next] ${message}`),
  })
  writeFileSync(versionFile, version)
  process.env[COMPILED_BY] = `${process.pid} ${root}`
  return version
}

/**
 * The config of a Next.js app of the App Router whose static base classes `next build` writes to CSS files:
 * `export default withUmber(nextConfig)`. It finds the module of the app that calls
 * `configure` by its `plugins: [compiled()]`, from `@umber-style/turbopack-next/runtime`. It works with
 * Turbopack. Development is not changed. When the app gets `compiled` or `configure` through an installed
 * component library, `packages` names that library.
 */
export function withUmber(
  nextConfig: NextConfig | ConfigFunction = {},
  options: UmberOptions = {}
): ConfigFunction {
  return async (phase, context) => {
    const config = typeof nextConfig === 'function' ? await nextConfig(phase, context) : nextConfig
    if (phase !== BUILD_PHASE) return config
    const root = process.cwd()
    const out = path.join(root, OUT)
    const version = await compile(root, out, config, options)
    const rule: Rule = {
      condition: { all: [{ not: 'foreign' }, { content: /\bstyled\b|\bcompiled\b/ }] },
      loaders: [{ loader: LOADER, options: { out, version } }],
    }
    const rules = { ...config.turbopack?.rules }
    for (const glob of ['*.ts', '*.tsx', '*.js', '*.jsx']) {
      rules[glob] = [rules[glob] ?? [], rule].flat() as Rule
    }
    return { ...config, turbopack: { ...config.turbopack, rules } }
  }
}
