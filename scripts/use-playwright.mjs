// Pins Playwright across the whole workspace to one version, in this checkout only (never committed), so the
// browser tier runs on the browsers that version came with: CI's older browsers do it through
// .github/actions/setup, and a machine can do it by hand.
//
//   node scripts/use-playwright.mjs 1.50.1   pin that version
//   pnpm install --no-frozen-lockfile        install it (the lockfile no longer matches)
//
// Undo it with `git checkout package.json pnpm-lock.yaml` and `pnpm install --frozen-lockfile`.
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../package.json', import.meta.url)
const [version = ''] = process.argv.slice(2)

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`::error::Expected a Playwright version such as 1.50.1, got "${version}"`)
  process.exit(1)
}

const manifest = JSON.parse(readFileSync(file, 'utf8'))
manifest.pnpm ??= {}
manifest.pnpm.overrides = {
  ...manifest.pnpm.overrides,
  playwright: version,
  'playwright-core': version,
  '@playwright/test': version,
}
writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`Pinned Playwright ${version}: run pnpm install --no-frozen-lockfile`)
