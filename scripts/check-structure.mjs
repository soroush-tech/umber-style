// Fails when the source layout breaks the rules of packages/packages.md ("Source layout"): a source
// file over 500 lines beyond the baseline, a file importing its own folder's index.ts, an import
// cycle between folders, a folder without an index.ts or a README.md, a path named in docs/, in a
// sidecar or in a reference page (.docs.md, .demo.mdx) that does not exist. Run it with `pnpm check:structure`; the pre-commit hook and the lint
// job of CI run it. The decisions are in structure-check.mjs.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isReferencePage } from './docs-check.mjs'
import { LAYOUT_PACKAGES, findStructureProblems } from './structure-check.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

const tracked = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { cwd: repoRoot, encoding: 'utf8' }
)
  .split('\0')
  .filter((file) => file !== '' && existsSync(join(repoRoot, file)))

// A path git ignores is a build output (`dist`, a generated report): present after a build, absent in
// a fresh checkout, so a page may name it without it having to exist. `check-ignore -q` exits 0 for
// an ignored path and non-zero for any other.
const isIgnored = (path) => {
  try {
    execFileSync('git', ['check-ignore', '-q', path], { cwd: repoRoot, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

const isLayoutSource = (file) =>
  LAYOUT_PACKAGES.some((pkg) => file.startsWith(`packages/${pkg}/src/`))
const read = (file) => readFileSync(join(repoRoot, file), 'utf8')

const files = tracked
  .filter(isLayoutSource)
  .map((path) => ({ path, text: /\.tsx?$/.test(path) ? read(path) : '' }))
const pages = tracked
  .filter(
    (file) =>
      isReferencePage(file) ||
      (file.endsWith('.md') && (file.startsWith('docs/') || isLayoutSource(file)))
  )
  .map((path) => ({ path, text: read(path) }))
const baseline = JSON.parse(read('scripts/check-structure.baseline.json'))

const problems = findStructureProblems({
  files,
  baseline,
  pages,
  exists: (path) => existsSync(join(repoRoot, path)) || isIgnored(path),
})

if (problems.length > 0) {
  console.error('The source layout breaks its rules:')
  for (const problem of problems) console.error(`  - ${problem}`)
  console.error('\nSee packages/packages.md, "Source layout".')
  process.exit(1)
}

console.log(`The source layout of ${files.length} files keeps its rules.`)
