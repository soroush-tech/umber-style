// What a package's manifest holds when it is packed (#263): no devDependencies. A consumer never
// installs them, and they name the private workspace package `@umber-style/eslint-config`, which is
// not on npm. The text keeps its two-space layout and final newline, so a restored file is the same
// bytes the checkout had.

/** The manifest text without its `devDependencies`; every other field stays, in its place. */
export const stripDevDependencies = (text) => {
  const { devDependencies: _dropped, ...manifest } = JSON.parse(text)
  return `${JSON.stringify(manifest, null, 2)}\n`
}
