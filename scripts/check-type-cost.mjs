// Fails when the types cost the type checker more than a budget, on one of three fixtures:
//
//   node scripts/check-type-cost.mjs <react|register-chain|hybrid>
//
// - react: the shapes of a design system that costs the React binding most
//   (packages/react/type-cost/designSystem.tsx). `pnpm typecheck` of @umber-style/react runs it.
// - register-chain: the app at the end of the three-layer chain of fixtures/register-bridge, which reads
//   its registered themes through the built declarations of two libraries. `pnpm typecheck` of that app
//   runs it, after the two layers are built.
// - hybrid: the shapes of a design system written once on `umber-style/react-hybrid`
//   (packages/react-hybrid/type-cost/designSystem.tsx). `pnpm typecheck` of `@umber-style/react-hybrid` runs it.
//
// Each compiles two programs with the TypeScript of the fixture's package, `--extendedDiagnostics` and
// `--singleThreaded` (with several checkers, a type that two files need is counted once in each, and
// how the files are shared out moves the total): the fixture, and a program that imports the same
// modules and does nothing with them. The difference of their instantiations is the cost of the
// fixture's shapes, without the engine's own source. A count of instantiations is the same on every run
// for one version of TypeScript and of @types/react, where a time is not.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

// Each budget is about 20% over what TypeScript 7.0.2 with @types/react 19.3.0 counts. Set it again,
// the same way, when either is upgraded.
const FIXTURES = {
  react: {
    what: 'the design system',
    packageDir: join(repoRoot, 'packages', 'react'),
    projectDir: join(repoRoot, 'packages', 'react', 'type-cost'),
    program: 'tsconfig.json',
    baseline: 'tsconfig.engine.json',
    // 175,511 counted (169,874 before `as` kept the props of the original next to those of what it names, #415; 165,045 before `as` took the props of what it names, #322; 152,811 before the case of two different themes related, #140, which counted 2,382,172 when the search for a mode below a node walked the theme; 149,358 before the props were inferred from an annotated function style, #117; 145,508 before `defineTheme` typed the marks into `$modes`, #121): about 136,500 for the components, the theme of `defineTheme` with its typed `$modes`, about 7,300 for the style functions that read it as references (#11). The form of the props before it counted 175,941.
    budget: 177_000,
  },
  'register-chain': {
    what: 'the app of the register chain',
    packageDir: join(repoRoot, 'fixtures', 'register-bridge', 'chain-app'),
    projectDir: join(repoRoot, 'fixtures', 'register-bridge', 'chain-app'),
    program: 'tsconfig.json',
    baseline: 'tsconfig.baseline.json',
    // 19,666 counted (15,595 before `as` kept the props of the original next to those of what it names, #415; 14,334 before `as` took the props of what it names, #322; 13,720 before the props were inferred from an annotated function style, #117).
    budget: 21_600,
  },
  hybrid: {
    what: 'the hybrid design system',
    packageDir: join(repoRoot, 'packages', 'react-hybrid'),
    projectDir: join(repoRoot, 'packages', 'react-hybrid', 'type-cost'),
    program: 'tsconfig.json',
    baseline: 'tsconfig.engine.json',
    // 12,508 counted (10,567 before `as` took the props of the component it names, #322; 11,858 when the budget was set): about 7,500 for the components over the three hosts, the rest for the theme and the sheet.
    budget: 14_300,
  },
}

const name = process.argv[2]
const fixture = FIXTURES[name]
if (!fixture) {
  console.error(`Unknown fixture "${name}" - expected ${Object.keys(FIXTURES).join(' or ')}`)
  process.exit(1)
}

/** The path of the `tsc` of the fixture's package. */
const findTsc = () => {
  const requireFromPackage = createRequire(join(fixture.packageDir, 'package.json'))
  return join(dirname(requireFromPackage.resolve('typescript/package.json')), 'bin', 'tsc')
}

/** The instantiations and types that the checker counts for the program of `project`. */
const measureProgram = (tsc, project) => {
  const run = spawnSync(
    process.execPath,
    [tsc, '-p', join(fixture.projectDir, project), '--extendedDiagnostics', '--singleThreaded'],
    { encoding: 'utf8' }
  )
  if (run.status !== 0) {
    process.stdout.write(run.stdout)
    process.stderr.write(run.stderr)
    throw new Error(`${project} does not compile`)
  }
  const readCount = (label) => Number(new RegExp(`^${label}:\\s+(\\d+)`, 'm').exec(run.stdout)?.[1])
  return { instantiations: readCount('Instantiations'), types: readCount('Types') }
}

const tsc = findTsc()
const program = measureProgram(tsc, fixture.program)
const base = measureProgram(tsc, fixture.baseline)
const instantiations = program.instantiations - base.instantiations
const types = program.types - base.types
console.log(
  `type cost of ${fixture.what}: ${instantiations} instantiations (budget ${fixture.budget}), ${types} types`
)
if (!(instantiations <= fixture.budget)) {
  console.error(
    'The types cost the checker more than the budget: see "How the cost of the types is kept" in docs/typed-styles.md.'
  )
  process.exit(1)
}
