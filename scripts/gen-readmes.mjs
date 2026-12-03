// Fills the generated regions of the README of each publishable package: its description, its install
// line, its examples (regions of the tests in packages/umber-style/readme-examples/) and its tables and
// limits (sections or regions of the pages of docs/). The decisions are in readme-gen.mjs, which has the
// tests; this file reads and writes the files and formats each result with oxfmt, so that
// `pnpm format:check` and `--check` agree.
// Run `pnpm gen:readmes` to update the READMEs; the pre-commit hook and the CI lint job run it with
// --check, which writes nothing and exits 1 when a README is stale or a region cannot be filled.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderReadme } from './readme-gen.mjs'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const packagesDir = join(repoRoot, 'packages')

const publishable = readdirSync(packagesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => existsSync(join(packagesDir, name, 'package.json')))
  .sort()
  .map((dir) => ({
    dir,
    manifest: JSON.parse(readFileSync(join(packagesDir, dir, 'package.json'), 'utf8')),
  }))
  .filter(({ manifest }) => manifest.private !== true)

const readFile = (path) => {
  const absolute = join(repoRoot, path)
  return existsSync(absolute) ? readFileSync(absolute, 'utf8') : null
}

// The formatter is run through node, by the file its package names: no shell, so no quoting to get wrong.
const oxfmt = join(repoRoot, 'node_modules', 'oxfmt', 'bin', 'oxfmt')
const format = (text, path) =>
  execFileSync(process.execPath, [oxfmt, '--stdin-filepath', path], {
    cwd: repoRoot,
    input: text,
    encoding: 'utf8',
  })

const isCheckMode = process.argv.includes('--check')
const stale = []
const problems = []

for (const { dir, manifest } of publishable) {
  const file = `packages/${dir}/README.md`
  const current = readFile(file)
  if (current === null) {
    problems.push(`${file}: no README`)
    continue
  }
  const rendered = renderReadme(current, { file, manifest, readFile })
  problems.push(...rendered.problems)
  if (rendered.problems.length > 0) continue
  const text = format(rendered.text, file)
  if (text === current) continue
  stale.push(file)
  if (!isCheckMode) writeFileSync(join(repoRoot, file), text)
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
if (isCheckMode && stale.length > 0) {
  console.error(
    `These READMEs are stale:\n${stale.map((file) => `  ${file}`).join('\n')}\nRun \`pnpm gen:readmes\` and commit.`
  )
  process.exit(1)
}
console.log(
  stale.length > 0
    ? `Regenerated ${stale.length} README(s).`
    : `The READMEs of ${publishable.length} packages are up to date.`
)
