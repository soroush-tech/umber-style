import type { NextConfig } from 'next'

const config: NextConfig = {
  // The workspace packages export TypeScript source: Next compiles them with the app.
  transpilePackages: [
    '@umber-fixtures/shared',
    '@umber-style/react',
    '@umber-style/core',
    '@umber-style/cache',
    '@umber-style/is-prop-valid',
  ],
  // The production build is what the tests run against.
  reactStrictMode: true,
  // Next writes an AGENTS.md of its own into the app in development.
  agentRules: false,
}

export default config
