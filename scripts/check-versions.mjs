// Fails when the publishable packages do not carry one version (the guard of issue #85), or an
// example installs another one (#337). Run it with `pnpm check:versions`; the pre-commit hook, the
// lint job of CI and cd-packages.yml (before anything is published) run it. The decisions are in
// versions-check.mjs.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findVersionProblems, selectPublishable } from './versions-check.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const packagesDir = join(repoRoot, 'packages')

/** The package.json of every folder under `parent` that has one; none when there is no `parent`. */
const readManifests = (parent) => {
  const parentDir = join(repoRoot, parent)
  if (!existsSync(parentDir)) return []
  return readdirSync(parentDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `${parent}/${entry.name}/package.json`)
    .filter((file) => existsSync(join(repoRoot, file)))
    .map((file) => ({ file, manifest: JSON.parse(readFileSync(join(repoRoot, file), 'utf8')) }))
}

const manifests = readManifests('packages').map(({ manifest }) => manifest)

const coreSource = readFileSync(join(packagesDir, 'core', 'src', 'state', 'sharedState.ts'), 'utf8')
const problems = findVersionProblems(manifests, coreSource, readManifests('examples'))

if (problems.length > 0) {
  console.error('The versions of the family do not agree:')
  for (const problem of problems) console.error(`  - ${problem}`)
  console.error('\nSee packages/packages.md: one version for the family, siblings as workspace:*.')
  console.error('A folder under examples/ names that version exactly.')
  process.exit(1)
}

console.log(`${selectPublishable(manifests).length} publishable packages carry one version.`)
