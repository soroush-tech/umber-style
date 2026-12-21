// The `prepack` and `postpack` of every publishable package (#263), run from the package's folder:
//
//   node ../../scripts/pack-manifest.mjs strip     (prepack)
//   node ../../scripts/pack-manifest.mjs restore   (postpack)
//
// `strip` keeps the manifest as `package.json.orig` and writes it back without `devDependencies`
// (packed-manifest.mjs); `pnpm pack` and `pnpm publish` then pack that. `restore` puts the original
// back. Both can run twice: `strip` keeps the first copy, `restore` does nothing with no copy.
import { existsSync, renameSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { stripDevDependencies } from './packed-manifest.mjs'

const [mode] = process.argv.slice(2)
if (mode === 'strip') {
  if (!existsSync('package.json.orig')) copyFileSync('package.json', 'package.json.orig')
  writeFileSync('package.json', stripDevDependencies(readFileSync('package.json.orig', 'utf8')))
} else if (mode === 'restore') {
  if (existsSync('package.json.orig')) renameSync('package.json.orig', 'package.json')
} else {
  console.error('usage: pack-manifest.mjs <strip|restore>')
  process.exit(1)
}
