// Turns the packages of one cd-packages run into the versions it publishes, in the CI checkout only
// (nothing is committed). Prints `PKGS=<dirs>` for $GITHUB_ENV, dependencies first.
//
//   node scripts/prerelease-versions.mjs <alpha|rc|stable> [--skip-released] [--dry-run]
//     [--plan | --version=<version>] <dir|all>...
//
// Two modes for the jobs of cd-packages.yml (#139):
// - --plan works the run out and writes no file: it prints `version=`, `packages=`, `first=` and
//   `rest=` for $GITHUB_OUTPUT (the lists as JSON arrays, dependencies first; on stable the core is
//   `first`, the rest after it). The `prepare` job runs it once.
// - --version=<version> writes the version given instead of working one out, to every package of the
//   run, so that `workspace:*` of each one resolves to it: the `publish` job of each package runs it with
//   the version and the packages of `prepare`, so a re-run of that job publishes the same version.
//
// A package.json holds the target version (`2.0.0`); this script never asks anyone to edit it.
// - stable: versions stay as they are; only the order changes, and every workspace dependency
//   outside the run must already have its version on npm.
// - alpha / rc: each package becomes `<target>-<channel>.N`, N one above the highest already on
//   npm for that target and channel among every publishable package (0 when there is none): one N
//   for the family (#138). A target that is already released
//   fails the run, or is dropped with --skip-released (the `all` dispatch).
// - A workspace dependency outside the run is pointed at its newest `<target>-<channel>.N` on npm,
//   so the version its dependents publish is on npm; with none there, the run stops: publish the
//   dependency first. A dependency whose target is already released keeps it.
// - alpha / rc: each package of the run depends on exactly the versions of its siblings: every
//   `workspace:` range of its published dependency fields becomes `workspace:*`, which `pnpm publish`
//   writes as the exact version (#106). A caret on a prerelease (`^0.9.1-alpha.0`) also takes the rcs
//   of that version, from another channel. A stable run keeps `workspace:^`.
// - The core also gets its `CORE_VERSION` set to its prerelease version (packages/core/src/state/sharedState.ts), so
//   the two-copies warning names the version that is installed.
// - A package.json that holds a prerelease is refused on every channel: the target is never a
//   prerelease, so a prerelease can never end up on `latest` by being published as it is.
// - `all` is every publishable package. --dry-run prints what would be published and changes no file.
// - stable with --skip-released drops a package whose target is already on npm, as on the other channels.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pinWorkspaceSiblings } from './exact-siblings.mjs'
import {
  checkGivenVersion,
  findRunVersion,
  formatPlan,
  readPrereleaseNumbers,
  splitCoreFirst,
} from './release-plan.mjs'
import { writeCoreVersion } from './versions-check.mjs'

const CHANNELS = ['alpha', 'rc', 'stable']
const REGISTRY = 'https://registry.npmjs.org'
const args = process.argv.slice(2)
const channel = args.shift()
const flags = args.filter((arg) => arg.startsWith('--'))
const shouldSkipReleased = flags.includes('--skip-released')
const isPlan = flags.includes('--plan')
const isDryRun = isPlan || flags.includes('--dry-run')
const givenVersion = flags.find((flag) => flag.startsWith('--version='))?.slice('--version='.length)
const names = args.filter((arg) => !arg.startsWith('--'))

const fail = (message) => {
  console.error(`::error::${message}`)
  process.exit(1)
}

if (!CHANNELS.includes(channel))
  fail(`Unknown channel "${channel}" - expected ${CHANNELS.join(', ')}`)
if (isPlan && givenVersion !== undefined) fail('--plan works the version out: drop --version')

const getPackageFile = (dir) => `packages/${dir}/package.json`
const workspace = readdirSync('packages', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(getPackageFile(entry.name)))
  .map(({ name: dir }) => ({ dir, pkg: JSON.parse(readFileSync(getPackageFile(dir), 'utf8')) }))
const byName = new Map(workspace.map((entry) => [entry.pkg.name, entry]))
const byDir = new Map(workspace.map((entry) => [entry.dir, entry]))

// Published dependencies only - devDependencies never reach a consumer's install.
const getWorkspaceDeps = ({ pkg }) =>
  Object.entries({ ...pkg.dependencies, ...pkg.peerDependencies })
    .filter(([, spec]) => spec.startsWith('workspace:'))
    .map(([name]) => byName.get(name))
    .filter(Boolean)

// Every version of a package on npm; [] before its first publish. Read from the registry, as
// check-release-notes does, so no `npm` binary is looked up on PATH.
const fetchVersions = async (name) => {
  const response = await fetch(`${REGISTRY}/${name}`, { signal: AbortSignal.timeout(15_000) })
  if (response.status === 404) return []
  if (!response.ok) fail(`The npm registry answered ${response.status} for ${name}`)
  return Object.keys((await response.json()).versions ?? {})
}

// Fetched once for every publishable package, in parallel; the checks below only read it.
const published = new Map(
  await Promise.all(
    workspace
      .filter(({ pkg }) => !pkg.private)
      .map(async ({ pkg }) => [pkg.name, await fetchVersions(pkg.name)])
  )
)
const getPublishedVersions = (name) => published.get(name) ?? []

const writeManifest = (entry) => {
  if (!isDryRun) writeFileSync(getPackageFile(entry.dir), `${JSON.stringify(entry.pkg, null, 2)}\n`)
}

// The core reports its own version (`CORE_VERSION`, the two-copies warning), so a prerelease writes it there too.
const CORE_SOURCE = 'packages/core/src/state/sharedState.ts'

const setVersion = (entry, version) => {
  console.error(`${entry.pkg.name}: ${entry.pkg.version} -> ${version}`)
  entry.pkg.version = version
  writeManifest(entry)
  if (entry.pkg.name !== '@umber-style/core') return
  const source = writeCoreVersion(readFileSync(CORE_SOURCE, 'utf8'), version)
  if (source === undefined) fail(`CORE_VERSION is not declared in ${CORE_SOURCE}`)
  if (!isDryRun) writeFileSync(CORE_SOURCE, source)
}

const requested = names.includes('all')
  ? workspace.filter(({ pkg }) => !pkg.private).map(({ dir }) => dir)
  : names
let run = requested.map((dir) => byDir.get(dir) ?? fail(`Unknown package: ${dir}`))

for (const { pkg } of run) {
  if (pkg.private) fail(`${pkg.name} is private - not publishable`)
  if (pkg.version.includes('-')) {
    fail(`${pkg.name}: package.json must hold the target version, not ${pkg.version}`)
  }
}

if (channel !== 'stable') {
  const unreleased = []
  for (const entry of run) {
    const { pkg } = entry
    if (!getPublishedVersions(pkg.name).includes(pkg.version)) unreleased.push(entry)
    else if (shouldSkipReleased)
      console.error(`${pkg.name}@${pkg.version} is already released - skipped.`)
    else fail(`${pkg.name}@${pkg.version} is already released - bump the version first.`)
  }
  run = unreleased
} else if (shouldSkipReleased) {
  // The `all` dispatch: a stable run publishes only what is not on npm yet (#139).
  run = run.filter(({ pkg }) => {
    const isReleased = getPublishedVersions(pkg.name).includes(pkg.version)
    if (isReleased) console.error(`${pkg.name}@${pkg.version} is already released - skipped.`)
    return !isReleased
  })
}

// Dependencies first, so a dependent never points at a version not yet on npm.
const ordered = []
const visit = (entry) => {
  if (ordered.includes(entry)) return
  getWorkspaceDeps(entry)
    .filter((dep) => run.includes(dep))
    .forEach(visit)
  ordered.push(entry)
}
run.forEach(visit)

// Every package of the run carries the one target of the family (check:versions).
const targets = [...new Set(ordered.map(({ pkg }) => pkg.version))]
if (targets.length > 1)
  fail(`The packages of the run carry different versions: ${targets.join(', ')}`)
const [runTarget] = targets

// One version for the run. One N for the family (#138): one above the highest `<target>-<channel>.N`
// of any publishable package, so a run, a re-run after a partial failure, or a run of one package
// gives every package the same label. Per package, a re-run gave the packages already published `.1`
// and the rest `.0`. With --version, the version `prepare` worked out, checked against the target.
let runVersion = ''
if (runTarget !== undefined) {
  runVersion = givenVersion ?? findRunVersion([...published.values()], runTarget, channel)
  const problem = checkGivenVersion(runVersion, runTarget, channel)
  if (problem) fail(problem)
}

if (channel !== 'stable') {
  for (const entry of ordered) setVersion(entry, runVersion)

  const pointed = new Set()
  for (const dep of ordered.flatMap(getWorkspaceDeps)) {
    if (run.includes(dep) || pointed.has(dep) || dep.pkg.private) continue
    pointed.add(dep)
    const target = dep.pkg.version
    const versions = getPublishedVersions(dep.pkg.name)
    if (versions.includes(target)) continue
    const numbers = readPrereleaseNumbers(versions, target, channel)
    if (numbers.length === 0) {
      fail(`${dep.pkg.name}@${target} has no ${channel} on npm yet - publish ${dep.dir} first.`)
    }
    setVersion(dep, `${target}-${channel}.${Math.max(...numbers)}`)
  }

  // A prerelease depends on exactly the siblings it is published with, whatever their channel.
  for (const entry of ordered) {
    const pinned = pinWorkspaceSiblings(entry.pkg)
    if (pinned.length === 0) continue
    console.error(`${entry.pkg.name}: depends on the exact version of ${pinned.join(', ')}`)
    writeManifest(entry)
  }
}

// A stable run publishes `^<target>` for each workspace dependency, so that target must
// already be on npm - or be published earlier in this run.
if (channel === 'stable') {
  for (const dep of new Set(ordered.flatMap(getWorkspaceDeps))) {
    if (run.includes(dep) || dep.pkg.private) continue
    if (!getPublishedVersions(dep.pkg.name).includes(dep.pkg.version)) {
      fail(`${dep.pkg.name}@${dep.pkg.version} is not on npm yet - publish ${dep.dir} first.`)
    }
  }
}

const dirs = ordered.map(({ dir }) => dir)
if (isPlan) {
  const coreDir = byName.get('@umber-style/core')?.dir
  console.log(
    formatPlan({ version: runVersion, packages: dirs, ...splitCoreFirst(dirs, coreDir, channel) })
  )
} else {
  console.log(`PKGS=${dirs.join(' ')}`)
}
