// Deprecates the alphas of every publishable package once their release is out: each
// `X.Y.Z-alpha.N` whose `X.Y.Z` is on npm gets `Prerelease - use <name>@^X.Y.Z`. An alpha whose
// release is not on npm yet is left alone and listed, as is a version already deprecated; any
// other prerelease (an rc, a `0.0.0-stage`) is never touched: `pnpm deprecate-version` does one.
//
//   pnpm deprecate-alpha            lists them, then deprecates them with npm's one-time code
//   pnpm deprecate-alpha --dry-run  lists them only
//
// Run it after a stable release. A code lasts about 30 seconds: when npm refuses one, the script
// asks for another, and a second run picks up what the first left.
import { fetchPackument, readPublishableNames, runDeprecations } from './npm-deprecate.mjs'

const ALPHA = /^(\d+\.\d+\.\d+)-alpha\.\d+$/
const isDryRun = process.argv.includes('--dry-run')

const toDeprecate = []
const waiting = []
const names = readPublishableNames()
const packuments = await Promise.all(names.map(fetchPackument))
for (const [index, name] of names.entries()) {
  const packument = packuments[index]
  for (const [version, meta] of Object.entries(packument?.versions ?? {})) {
    const release = ALPHA.exec(version)?.[1]
    if (!release || meta.deprecated) continue
    if (packument.versions[release]) {
      toDeprecate.push({
        spec: `${name}@${version}`,
        message: `Prerelease - use ${name}@^${release}`,
      })
    } else {
      waiting.push(`${name}@${version}`)
    }
  }
}

if (waiting.length > 0) {
  console.log('Left alone, their release is not on npm yet:')
  for (const spec of waiting) console.log(`  ${spec}`)
  console.log('')
}
await runDeprecations(toDeprecate, isDryRun)
