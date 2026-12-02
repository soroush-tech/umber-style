import type { NextConfig } from 'next'

const config: NextConfig = {
  // The workspace packages export TypeScript source: Next compiles them with the app.
  transpilePackages: [
    '@umber-style/react',
    '@umber-style/core',
    '@umber-style/cache',
    '@umber-style/is-prop-valid',
    '@umber-style/rtl',
  ],
  // The production build is what the tests run against.
  reactStrictMode: true,
  // Next writes an AGENTS.md of its own into the app in development.
  agentRules: false,
}

export default config
