// The production server that `nuxt build` wrote, on the port of the end-to-end tests.
process.env.NODE_ENV = 'production'
process.env.NITRO_PORT ??= '4120'
await import('./.output/server/index.mjs')
