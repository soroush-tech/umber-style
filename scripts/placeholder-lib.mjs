// The logic of placeholder.mjs (placeholder.md): checking that a name is free on npm, building the
// 0.0.0 placeholder folder and publishing it. Every call to npm goes through an injected `run`.
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Only these reach the shell: a package name and a one-time code.
const NAME = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const OTP = /^\d{6,8}$/

export const USAGE = 'Usage: pnpm placeholder <name...> [--otp <code>] [--dry-run]'
const DESCRIPTION = 'Placeholder. The first release is on its way.'

/** Whether `name` is a package name npm accepts (lowercase, an optional `@scope/`). */
export const isValidName = (name) => name.length <= 214 && NAME.test(name)

/** Reads the command line: `{ names, otp, isDryRun }`, or `{ error }` when it cannot be used. */
export const parseArgs = (args) => {
  const names = []
  let otp
  let isDryRun = false
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg === '--dry-run') isDryRun = true
    else if (arg === '--otp' || arg.startsWith('--otp=')) {
      otp = arg === '--otp' ? args[++index] : arg.slice('--otp='.length)
      if (!otp || !OTP.test(otp)) return { error: '--otp takes a code of 6 to 8 digits.' }
    } else names.push(arg)
  }
  if (names.length === 0) return { error: USAGE }
  const bad = names.find((name) => !isValidName(name))
  if (bad !== undefined) return { error: `"${bad}" is not a valid package name.` }
  return { names, otp, isDryRun }
}

/** The `npm` runner: through the shell, which finds npm on every platform. */
export const runNpm = (command) => {
  const result = spawnSync(command, { shell: true, encoding: 'utf8' })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

/**
 * `{ state: 'free' }` when npm has no such package (E404), `{ state: 'taken', version }` when it has
 * one, `{ state: 'unknown', detail }` when npm failed for another reason (network, login).
 */
export const checkName = (name, run) => {
  const result = run(`npm view "${name}" version`)
  if (result.status === 0) return { state: 'taken', version: result.stdout.trim() }
  if (result.stderr.includes('E404')) return { state: 'free' }
  return { state: 'unknown', detail: result.stderr.trim() }
}

/**
 * Whether npm shows `0.0.0` of `name`. For a new name npm may only have staged it: until it is approved
 * the registry has nothing, or a `0.0.0-stage` of npm's own.
 */
const isLive = (name, run) =>
  run(`npm view --prefer-online "${name}" version`).stdout.trim() === '0.0.0'

/** Writes the files of the placeholder of `name` into a new temporary folder; returns its path. */
export const buildFolder = (name, licensePath) => {
  const dir = mkdtempSync(join(tmpdir(), 'placeholder-'))
  const manifest = {
    name,
    version: '0.0.0',
    description: DESCRIPTION,
    license: 'MIT',
    repository: { type: 'git', url: 'git+https://github.com/soroush-tech/umber-style.git' },
    homepage: 'https://github.com/soroush-tech/umber-style#readme',
  }
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  writeFileSync(join(dir, 'README.md'), `# ${name}\n\n${DESCRIPTION}\n`)
  copyFileSync(licensePath, join(dir, 'LICENSE'))
  return dir
}

/**
 * Publishes (or with `isDryRun`, packs without publishing) the placeholder of each name that is
 * free. Returns `{ published, skipped, failed }`, lists of names; `skipped` holds the taken ones.
 */
export const publishPlaceholders = ({ names, otp, isDryRun, run, licensePath, log }) => {
  const result = { published: [], skipped: [], failed: [] }
  for (const name of names) {
    const found = checkName(name, run)
    if (found.state === 'taken') {
      log(`skipped  ${name}  (taken, at ${found.version})`)
      result.skipped.push(name)
      continue
    }
    if (found.state === 'unknown') {
      log(`failed   ${name}  (could not check npm: ${found.detail})`)
      result.failed.push(name)
      continue
    }
    const dir = buildFolder(name, licensePath)
    try {
      const command = isDryRun
        ? `npm pack --dry-run "${dir}"`
        : `npm publish "${dir}" --access public${otp ? ` --otp=${otp}` : ''}`
      const done = run(command)
      if (done.status !== 0) {
        log(`failed   ${name}\n${done.stderr.trim()}`)
        result.failed.push(name)
      } else {
        if (isDryRun) log(`${done.stdout}${done.stderr}`.trim())
        if (isDryRun) log(`would publish  ${name}@0.0.0`)
        else if (isLive(name, run)) log(`published  ${name}@0.0.0`)
        else
          log(
            `sent     ${name}@0.0.0  (npm does not show it yet: it may wait for approval, npm stage list)`
          )
        result.published.push(name)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
  return result
}

/** The closing lines: the three counts, and for a real publish of scoped names the next step. */
export const summarize = ({ published, skipped, failed }, isDryRun) => {
  const lines = [
    '',
    `${isDryRun ? 'Would publish' : 'Published'}: ${published.length}  Skipped (taken): ${skipped.length}  Failed: ${failed.length}`,
  ]
  const scoped = published.filter((name) => name.startsWith('@umber-style/'))
  if (!isDryRun && scoped.length > 0) {
    lines.push(
      '',
      'Next, on npmjs.com, set up the trusted publisher of each of these (organization soroush-tech,',
      'repository umber-style, workflow cd-packages.yml, environment cd-packages):',
      ...scoped.map((name) => `  ${name}`)
    )
  }
  return lines
}
