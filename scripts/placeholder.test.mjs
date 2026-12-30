import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import {
  buildFolder,
  checkName,
  isValidName,
  parseArgs,
  publishPlaceholders,
  runNpm,
  summarize,
  USAGE,
} from './placeholder-lib.mjs'

const licensePath = join(import.meta.dirname, '..', 'LICENSE')
const ok = (stdout = '', stderr = '') => ({ status: 0, stdout, stderr })
const fail = (stderr) => ({ status: 1, stdout: '', stderr })

describe('isValidName', () => {
  it('accepts lowercase names, scoped or not', () => {
    assert.equal(isValidName('umber-style-vue'), true)
    assert.equal(isValidName('@umber-style/vue'), true)
  })

  it('refuses the rest', () => {
    for (const name of ['Umber', '@scope', '@/x', 'a b', '-x', 'a;b', 'a'.repeat(215)]) {
      assert.equal(isValidName(name), false, name)
    }
  })
})

describe('parseArgs', () => {
  it('reads names and flags', () => {
    assert.deepEqual(parseArgs(['a', '--dry-run', 'b', '--otp', '123456']), {
      names: ['a', 'b'],
      otp: '123456',
      isDryRun: true,
    })
    assert.deepEqual(parseArgs(['a']), { names: ['a'], otp: undefined, isDryRun: false })
    assert.deepEqual(parseArgs(['a', '--otp=123456']), {
      names: ['a'],
      otp: '123456',
      isDryRun: false,
    })
  })

  it('needs a name', () => {
    assert.deepEqual(parseArgs([]), { error: USAGE })
    assert.deepEqual(parseArgs(['--dry-run']), { error: USAGE })
  })

  it('refuses a bad name and a bad code', () => {
    assert.match(parseArgs(['Bad']).error, /not a valid package name/)
    assert.match(parseArgs(['a', '--otp']).error, /--otp/)
    assert.match(parseArgs(['a', '--otp', 'abc']).error, /--otp/)
    assert.match(parseArgs(['a', '--otp=']).error, /--otp/)
  })
})

describe('runNpm', () => {
  it('returns the status and the output of a command', () => {
    const result = runNpm('node -e "console.log(1);console.error(2)"')
    assert.equal(result.status, 0)
    assert.equal(result.stdout.trim(), '1')
    assert.equal(result.stderr.trim(), '2')
  })

  it('returns the status of a failing command', () => {
    const result = runNpm('node -e "process.exit(3)"')
    assert.equal(result.status, 3)
  })
})

describe('checkName', () => {
  it('tells free, taken and unknown apart', () => {
    assert.deepEqual(
      checkName('a', () => fail('npm error code E404')),
      { state: 'free' }
    )
    assert.deepEqual(
      checkName('a', () => ok('1.2.3\n')),
      { state: 'taken', version: '1.2.3' }
    )
    assert.deepEqual(
      checkName('a', () => fail(' network down \n')),
      {
        state: 'unknown',
        detail: 'network down',
      }
    )
  })
})

describe('buildFolder', () => {
  it('writes the manifest, the readme and the license', () => {
    const dir = buildFolder('@umber-style/vue', licensePath)
    const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    assert.equal(manifest.name, '@umber-style/vue')
    assert.equal(manifest.version, '0.0.0')
    assert.equal(manifest.license, 'MIT')
    assert.equal(
      readFileSync(join(dir, 'README.md'), 'utf8'),
      '# @umber-style/vue\n\nPlaceholder. The first release is on its way.\n'
    )
    assert.equal(readFileSync(join(dir, 'LICENSE'), 'utf8'), readFileSync(licensePath, 'utf8'))
  })
})

describe('publishPlaceholders', () => {
  const setup = (answers) => {
    const commands = []
    const logs = []
    const run = (command) => {
      commands.push(command)
      return answers(command)
    }
    return { commands, logs, run, log: (line) => logs.push(line) }
  }

  it('publishes a free name, with the code, and removes the folder', () => {
    let dir
    const { commands, run, log } = setup((command) => {
      if (command.startsWith('npm view')) return fail('E404')
      dir = /"(.+)"/.exec(command)[1]
      assert.equal(existsSync(join(dir, 'package.json')), true)
      return ok()
    })
    const result = publishPlaceholders({
      names: ['a'],
      otp: '123456',
      isDryRun: false,
      run,
      licensePath,
      log,
    })
    assert.deepEqual(result, { published: ['a'], skipped: [], failed: [] })
    assert.match(commands[1], /^npm publish ".+" --access public --otp=123456$/)
    assert.equal(existsSync(dir), false)
  })

  it('publishes with no code', () => {
    const { commands, run, log } = setup((command) =>
      command.startsWith('npm view') ? fail('E404') : ok()
    )
    publishPlaceholders({ names: ['a'], isDryRun: false, run, licensePath, log })
    assert.match(commands[1], /^npm publish ".+" --access public$/)
  })

  it('says published only when npm shows the version, and else that it may wait for approval', () => {
    for (const [shown, line] of [
      [ok('0.0.0\n'), /^published  a@0\.0\.0$/],
      [ok('0.0.0-stage\n'), /^sent     a@0\.0\.0 .*npm stage list/],
      [fail('E404'), /^sent     a@0\.0\.0 .*npm stage list/],
    ]) {
      const { logs, run, log } = setup((command) => {
        if (command.startsWith('npm publish')) return ok()
        return command.includes('--prefer-online') ? shown : fail('E404')
      })
      const result = publishPlaceholders({ names: ['a'], isDryRun: false, run, licensePath, log })
      assert.deepEqual(result.published, ['a'])
      assert.match(logs[0], line)
    }
  })

  it('skips a taken name and fails an unknown one', () => {
    const { commands, logs, run, log } = setup((command) =>
      command.includes('"t"') ? ok('1.0.0') : fail('offline')
    )
    const result = publishPlaceholders({
      names: ['t', 'u'],
      isDryRun: false,
      run,
      licensePath,
      log,
    })
    assert.deepEqual(result, { published: [], skipped: ['t'], failed: ['u'] })
    assert.equal(commands.length, 2)
    assert.match(logs[0], /taken, at 1\.0\.0/)
    assert.match(logs[1], /could not check npm: offline/)
  })

  it('fails a name npm refuses to publish, and removes the folder', () => {
    let dir
    const { logs, run, log } = setup((command) => {
      if (command.startsWith('npm view')) return fail('E404')
      dir = /"(.+)"/.exec(command)[1]
      return fail('E403 no permission\n')
    })
    const result = publishPlaceholders({ names: ['a'], isDryRun: false, run, licensePath, log })
    assert.deepEqual(result, { published: [], skipped: [], failed: ['a'] })
    assert.match(logs[0], /E403 no permission/)
    assert.equal(existsSync(dir), false)
  })

  it('packs without publishing on a dry run', () => {
    const { commands, logs, run, log } = setup((command) =>
      command.startsWith('npm view') ? fail('E404') : ok('', 'npm notice package.json\n')
    )
    const result = publishPlaceholders({
      names: ['a'],
      otp: '123456',
      isDryRun: true,
      run,
      licensePath,
      log,
    })
    assert.deepEqual(result.published, ['a'])
    assert.match(commands[1], /^npm pack --dry-run ".+"$/)
    assert.equal(
      commands.some((command) => command.includes('publish')),
      false
    )
    assert.deepEqual(logs, ['npm notice package.json', 'would publish  a@0.0.0'])
  })
})

describe('summarize', () => {
  it('counts, and reminds of the trusted publisher after a real publish of a scoped name', () => {
    const lines = summarize(
      { published: ['@umber-style/vue', 'x'], skipped: ['t'], failed: [] },
      false
    )
    assert.equal(lines[1], 'Published: 2  Skipped (taken): 1  Failed: 0')
    assert.match(
      lines.join('\n'),
      /trusted publisher[\s\S]*cd-packages\.yml[\s\S]*@umber-style\/vue/
    )
    assert.doesNotMatch(lines.join('\n'), /^ {2}x$/m)
  })

  it('has no reminder on a dry run or for unscoped names', () => {
    assert.equal(
      summarize({ published: ['@umber-style/vue'], skipped: [], failed: [] }, true).length,
      2
    )
    assert.equal(summarize({ published: ['x'], skipped: [], failed: [] }, false).length, 2)
  })
})
