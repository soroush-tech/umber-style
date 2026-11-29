// Deprecates one version of every publishable package that has it, with one message: a prerelease
// that a later one supersedes (`0.9.1-rc.0`), or a release with a known defect. A package without
// that version, or whose copy is deprecated already, is left alone and listed.
//
//   pnpm deprecate-version <version> "<message>"            lists them, then deprecates them
//   pnpm deprecate-version <version> "<message>" --dry-run  lists them only
//
// A code lasts about 30 seconds: when npm refuses one, the script asks for another, and a second
// run picks up what the first left.
import {
  fetchPackument,
  isSafeMessage,
  readPublishableNames,
  runDeprecations,
} from './npm-deprecate.mjs'

const VERSION = /^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/

const args = process.argv.slice(2)
const isDryRun = args.includes('--dry-run')
const [version, message] = args.filter((arg) => arg !== '--dry-run')

if (!version || !VERSION.test(version) || !message) {
  console.error('Usage: pnpm deprecate-version <version> "<message>" [--dry-run]')
  process.exit(1)
}
if (!isSafeMessage(message)) {
  console.error('The message may not hold a quote, a backslash, a dollar sign or a backtick.')
  process.exit(1)
}

const names = readPublishableNames()
const packuments = await Promise.all(names.map(fetchPackument))
const items = []
const leftAlone = []
for (const [index, name] of names.entries()) {
  const meta = packuments[index]?.versions?.[version]
  if (!meta) leftAlone.push(`${name}@${version}  (not on npm)`)
  else if (meta.deprecated) leftAlone.push(`${name}@${version}  (deprecated already)`)
  else items.push({ spec: `${name}@${version}`, message })
}

if (leftAlone.length > 0) {
  console.log('Left alone:')
  for (const line of leftAlone) console.log(`  ${line}`)
  console.log('')
}
await runDeprecations(items, isDryRun)
