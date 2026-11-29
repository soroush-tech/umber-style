// What the deprecation scripts share: the packages this repo publishes, their registry documents,
// and `npm deprecate` run one version after another with npm's one-time code.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'

const REGISTRY = 'https://registry.npmjs.org'
// Only these reach the shell: a package name, a version, a message, and a one-time code.
const NAME = /^(@[a-z0-9.-]+\/)?[a-z0-9.-]+$/
const OTP = /^\d{6,8}$/
// A message holds no quote, backslash, dollar sign or backtick, so the shell reads it as one word.
const MESSAGE = /^[^"\\$`]+$/

const packagesDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'packages')

/** The names of the packages this repo publishes. */
export const readPublishableNames = () =>
  readdirSync(packagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(packagesDir, entry.name, 'package.json'))
    .filter((manifest) => existsSync(manifest))
    .map((manifest) => JSON.parse(readFileSync(manifest, 'utf8')))
    .filter((pkg) => !pkg.private && NAME.test(pkg.name))
    .map((pkg) => pkg.name)

/** A package's registry document, or `null` when it was never published. */
export const fetchPackument = async (name) => {
  const response = await fetch(`${REGISTRY}/${name.replace('/', '%2f')}`, {
    headers: { 'Cache-Control': 'no-cache' },
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`${name}: the registry answered ${response.status}`)
  return response.json()
}

/** Whether `message` can be handed to the shell as one argument. */
export const isSafeMessage = (message) => MESSAGE.test(message)

/** Runs `npm deprecate` through the shell, which finds npm on every platform. */
const deprecate = ({ spec, message }, otp) =>
  spawnSync(`npm deprecate "${spec}" "${message}" --otp=${otp}`, {
    shell: true,
    stdio: ['ignore', 'ignore', 'inherit'],
  }).status === 0

/**
 * Lists `items` (`{ spec, message }`), then deprecates them with npm's one-time code, asking for
 * a new code each time npm refuses one; an empty code stops. With `isDryRun`, lists only. Exits
 * the process: 0 when every item was deprecated (or with nothing to do), 1 when it stopped early.
 */
export const runDeprecations = async (items, isDryRun) => {
  if (items.length === 0) {
    console.log('Nothing to deprecate.')
    process.exit(0)
  }
  console.log('To deprecate:')
  for (const { spec, message } of items) console.log(`  ${spec}  ->  ${message}`)
  if (isDryRun) {
    console.log('\nDry run: nothing was changed.')
    process.exit(0)
  }

  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  const askCode = async (question) => {
    const answer = (await prompt.question(question)).trim()
    if (OTP.test(answer) || answer === '') return answer
    return askCode('That is not a one-time code. Try again (Enter to stop): ')
  }
  const deprecateAll = async (rest, otp, done = 0) => {
    const [item, ...others] = rest
    if (!item || !otp) return done
    if (!deprecate(item, otp)) {
      const next = await askCode(
        `npm refused ${item.spec}; the code may have expired. New code (Enter to stop): `
      )
      return deprecateAll(rest, next, done)
    }
    console.log(`  done  ${item.spec}`)
    return deprecateAll(others, otp, done + 1)
  }

  const done = await deprecateAll(
    items,
    await askCode(`\nnpm one-time code to deprecate these ${items.length} (Enter to stop): `)
  )
  prompt.close()
  if (done < items.length) {
    console.log(`\nStopped after ${done} of ${items.length}. Run it again to finish.`)
    process.exit(1)
  }
  console.log(`\nDeprecated ${done}.`)
  process.exit(0)
}
