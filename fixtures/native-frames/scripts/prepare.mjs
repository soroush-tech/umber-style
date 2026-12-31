// Makes the app that is put on a device, outside the workspace: the packages are built and packed as they
// would be published, and installed from those files, beside the copies of `src/` and `device/`.
//
//   node fixtures/native-frames/scripts/prepare.mjs <folder>
//
// The folder is new or empty: after a change, give another one. Keep its path short on Windows (`C:\uf`): a
// native build writes paths longer than the folder by a few hundred characters.
import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const fixture = join(dirname(fileURLToPath(import.meta.url)), '..')
const repo = join(fixture, '..', '..')
const PACKAGES = ['core', 'cache', 'react-native', 'motion']

const [folder] = process.argv.slice(2)
if (!folder) {
  console.error('usage: node fixtures/native-frames/scripts/prepare.mjs <folder>')
  process.exit(1)
}
const out = resolve(folder)
if (existsSync(out) && readdirSync(out).length > 0) {
  console.error(`${out} is not empty: give a new folder.`)
  process.exit(1)
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
const run = (command, cwd) => execSync(command, { cwd, stdio: 'inherit' })

run(`pnpm ${PACKAGES.map((name) => `--filter @umber-style/${name}`).join(' ')} build`, repo)

const tarballs = join(out, 'tarballs')
mkdirSync(tarballs, { recursive: true })
for (const name of PACKAGES) {
  run(`pnpm pack --pack-destination "${tarballs}"`, join(repo, 'packages', name))
}

const manifest = readJson(join(fixture, 'device', 'package.json'))
for (const file of readdirSync(tarballs)) {
  const [, name] = /^umber-style-(.+?)-\d+\.\d+\.\d+.*\.tgz$/.exec(file)
  const dependency = `@umber-style/${name}`
  const path = relative(out, join(tarballs, file)).replaceAll('\\', '/')
  manifest.dependencies[dependency] = `file:${path}`
  // Each sibling a tarball names is the tarball here, not a version of the registry.
  manifest.overrides = { ...manifest.overrides, [dependency]: `$${dependency}` }
}
writeJson(join(out, 'package.json'), manifest)
for (const file of ['app.json', 'index.tsx', 'tsconfig.json']) {
  cpSync(join(fixture, 'device', file), join(out, file))
}
cpSync(join(fixture, 'src'), join(out, 'src'), {
  recursive: true,
  filter: (path) => !/\.(test\.ts|md)$/.test(path),
})
run('npm install --no-audit --no-fund', out)

const installed = [
  'expo',
  'react',
  'react-native',
  'react-native-reanimated',
  'react-native-worklets',
  ...PACKAGES.map((name) => `@umber-style/${name}`),
]
const versions = Object.fromEntries(
  installed.map((name) => [name, readJson(join(out, 'node_modules', name, 'package.json')).version])
)
const commit = execSync('git rev-parse --short HEAD', { cwd: repo, encoding: 'utf8' }).trim()
writeJson(join(out, 'versions.json'), { ...versions, commit })

console.log(`\nThe app is in ${out}. With a phone on a cable:  cd "${out}"  and  npm run android`)
