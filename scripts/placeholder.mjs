// Publishes the 0.0.0 placeholder of each new package name that is free on npm.
//
//   pnpm placeholder <name...> [--otp <code>] [--dry-run]
//
// --dry-run packs each placeholder without publishing it. See placeholder.md.
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, publishPlaceholders, runNpm, summarize } from './placeholder-lib.mjs'

const parsed = parseArgs(process.argv.slice(2))
if (parsed.error) {
  console.error(parsed.error)
  process.exit(1)
}

const licensePath = join(dirname(fileURLToPath(import.meta.url)), '..', 'LICENSE')
const result = publishPlaceholders({
  ...parsed,
  run: runNpm,
  licensePath,
  log: console.log,
})
for (const line of summarize(result, parsed.isDryRun)) console.log(line)
process.exit(result.failed.length > 0 ? 1 : 0)
