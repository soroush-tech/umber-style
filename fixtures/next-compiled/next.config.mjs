import { createRunnableDevEnvironment, resolveConfig } from 'vite'

const name = process.env.UMBER_BUILD ?? 'plain'
const isPpr = name.startsWith('ppr-')
const isExport = name.startsWith('export-')
// The pages that a build has next to those of `.tsx`: an export has none that need a server.
const pages = isPpr ? ['ppr.tsx'] : isExport ? [] : ['full.tsx']

/** @type {import('next').NextConfig} */
const config = {
  // An export is written to `distDir`, and built in `.next`, which is emptied first.
  distDir: `${isExport ? 'dist' : '.next'}/${name}`,
  output: isExport ? 'export' : undefined,
  // Read by kit/setup.ts, in the browser too.
  env: { UMBER_BUILD: name },
  pageExtensions: [...pages, 'tsx'],
  cacheComponents: isPpr,
  // The workspace packages export TypeScript source: Next.js compiles them with the app.
  transpilePackages: [
    '@umber-style/react',
    '@umber-style/next',
    '@umber-style/core',
    '@umber-style/cache',
    '@umber-style/compiler',
    '@umber-style/turbopack-next',
    '@umber-style/is-prop-valid',
  ],
  reactStrictMode: true,
}

/** `withUmber` from its source, which Node does not load: an app with the published package imports it. */
async function loadWithUmber() {
  const resolved = await resolveConfig({ configFile: false, logLevel: 'silent' }, 'serve')
  const environment = createRunnableDevEnvironment('ssr', resolved, { hot: false })
  await environment.init()
  return environment.runner.import('@umber-style/turbopack-next')
}

export default name.endsWith('plain') ? config : (await loadWithUmber()).withUmber(config)
