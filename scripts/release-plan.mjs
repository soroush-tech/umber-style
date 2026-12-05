// The pure part of the plan of scripts/prerelease-versions.mjs (#139): the one version of a release run,
// whether a version handed to a publish job is one the run can have, which packages publish first, and
// the lines the `prepare` job of cd-packages.yml writes to $GITHUB_OUTPUT. No file, no registry: the
// script reads them and passes what it read.

/** The N of every `<target>-<channel>.N` in `versions`. */
export function readPrereleaseNumbers(versions, target, channel) {
  const prefix = `${target}-${channel}.`
  return versions
    .filter((version) => version.startsWith(prefix))
    .map((version) => Number(version.slice(prefix.length)))
    .filter(Number.isInteger)
}

/**
 * The version of a run of `target` on `channel`: the target itself on `stable`; on `alpha` and `rc`,
 * `<target>-<channel>.N` with N one above the highest of any list of `versionLists` (every version
 * on npm of each package of the family), 0 when none has one: one N for the family (#138).
 */
export function findRunVersion(versionLists, target, channel) {
  if (channel === 'stable') return target
  const numbers = versionLists.flatMap((versions) =>
    readPrereleaseNumbers(versions, target, channel)
  )
  const next = numbers.length ? Math.max(...numbers) + 1 : 0
  return `${target}-${channel}.${next}`
}

/**
 * Why `version` cannot be the version of a run of `target` on `channel`, or `undefined` when it can:
 * the target on `stable`, `<target>-<channel>.N` on `alpha` and `rc`.
 */
export function checkGivenVersion(version, target, channel) {
  const isStable = channel === 'stable'
  const suffix = version.slice(`${target}-${channel}.`.length)
  const fits = isStable
    ? version === target
    : version.startsWith(`${target}-${channel}.`) && /^(0|[1-9]\d*)$/.test(suffix)
  if (fits) return undefined
  const expected = isStable ? target : `${target}-${channel}.N`
  return `${version} is not a version of ${target} on ${channel} (expected ${expected})`
}

/**
 * The packages of a run in two waves, each in the order given: on `stable` the core goes `first`, so
 * the exact target its dependents publish is on npm when they land; on `alpha` and `rc` every package
 * is in `rest`, and `first` is empty.
 */
export function splitCoreFirst(dirs, coreDir, channel) {
  const first = channel === 'stable' ? dirs.filter((dir) => dir === coreDir) : []
  return { first, rest: dirs.filter((dir) => !first.includes(dir)) }
}

/** The plan as `key=value` lines for $GITHUB_OUTPUT; the lists are JSON arrays, for a matrix. */
export function formatPlan({ version, packages, first, rest }) {
  return [
    `version=${version}`,
    `packages=${JSON.stringify(packages)}`,
    `first=${JSON.stringify(first)}`,
    `rest=${JSON.stringify(rest)}`,
  ].join('\n')
}
