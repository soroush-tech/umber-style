// The pure part of the previous-patch step of smoke-packed.mjs (previous-patch.md): which published
// version is the previous patch of the same minor.

const readStable = (version) => /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number)

/**
 * The highest stable version of the same major and minor as `version` with a lower patch, or
 * `undefined` when there is none (`x.y.0`, or nothing of that minor published). A prerelease
 * suffix of `version` is ignored: `0.11.1-alpha.0` is the patch `0.11.1`.
 */
export function pickPreviousPatch(version, published) {
  const [major, minor, patch] = version.split('-')[0].split('.').map(Number)
  const lower = published
    .map(readStable)
    .filter((found) => found?.[0] === major && found[1] === minor && found[2] < patch)
    .sort((a, b) => b[2] - a[2])
  return lower[0]?.join('.')
}
