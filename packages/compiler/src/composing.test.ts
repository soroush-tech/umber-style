// @vitest-environment node
// A value that composes (`markValue` with `carry` and `finish`) over a base that has the plan of a build:
// the class and its rules are those of the same styles with no plan.
import { type ClassValue, markValue, type StyleInput, type StyleObject } from '@umber-style/core'
import { createConfiguredEngine, createLazyStyled } from '@umber-style/core/internal'
import { createBaseExtractor } from './compile/extractBase'
import { createKnownBases, PLAN } from './knownBases'

const theme = { palette: { primary: 'teal' } }

/** A style that adds `name` to the `transition` list that its element has. */
function add(name: string): StyleObject {
  const key = `--add-${name}`
  const value = markValue('add', { name }, undefined, {
    carry: ({ transition }) => (transition === undefined ? {} : { transition }),
    finish: ({ [key]: _value, transition, ...rest }) => ({
      ...rest,
      transition: transition === undefined ? name : `${String(transition)}, ${name}`,
    }),
  })
  return { [key]: value as never }
}

/** An engine whose plugin finds the bases that are known, and how often it found one. */
function createEngine() {
  const bases = createKnownBases()
  const found = vi.fn()
  const engine = createConfiguredEngine<typeof theme>({
    prefix: 'app',
    serverTheme: theme,
    plugins: [
      {
        name: 'known',
        declaration: () => undefined,
        findBase: (request) => {
          const base = bases.find(request)
          if (base) found()
          return base
        },
      },
    ],
  })
  return { engine, bases, found }
}

const fixed = { transition: 'opacity 1s' }
const themed = ({ theme: { palette } }: { theme: typeof theme }) => ({
  color: palette.primary,
  ...fixed,
})
const sized = ({ size }: { size?: number }) => ({ padding: size, ...add('x') })

interface Case {
  readonly styles: readonly unknown[]
  readonly inherited?: readonly unknown[]
  readonly given?: StyleObject
}

const cases: readonly (readonly [string, Case])[] = [
  ['a fixed base', { styles: [fixed, sized] }],
  ['a base that reads the theme', { styles: [themed, sized] }],
  ['a wrapped fixed component', { styles: [sized], inherited: [fixed] }],
  ['a wrapped themed component', { styles: [{ margin: 3 }, sized], inherited: [themed] }],
  ['a base that composes itself', { styles: [fixed, add('b'), sized] }],
  ['`style` on a fixed component', { styles: [fixed], given: add('s') }],
  ['`style` on a themed component', { styles: [themed], given: add('s') }],
  ['`style` over a base and a props style', { styles: [themed, sized], given: add('s') }],
]

describe.each(['mark', 'link'] as const)('a composing value over a planned base (%s)', (how) => {
  it.each(cases)('makes the class of no plan: %s', (_title, { styles, inherited = [], given }) => {
    const define = (own: readonly unknown[], tag: unknown) =>
      createLazyStyled(() => () => null, { tag, options: {}, args: own } as never) as never
    // The extractor of the build gives the plan.
    const build = createEngine()
    const component = define(styles, inherited.length > 0 ? define(inherited, 'i') : 'i')
    const { plan, classes } = createBaseExtractor(build.engine as never)(component) as {
      plan: unknown
      classes: readonly string[]
    }
    expect(plan).toBeTypeOf('object')

    const plain = createEngine()
    const planned = createEngine()
    planned.bases[how](planned.engine.cache, classes)
    const read = (engine: typeof plain.engine, options: object) => {
      const styler = engine.createStyler(options, styles as StyleInput[], inherited as StyleInput[])
      const names = styler.getClassName({ size: 4 } as never, given as ClassValue)
      return { names, last: engine.cache.getRules(names.split(' ').at(-1) as string).join('') }
    }
    const without = read(plain.engine, {})
    const withPlan = read(planned.engine, { [PLAN]: plan })

    expect(withPlan).toEqual(without)
    expect(without.last).toContain('opacity 1s')
    expect(planned.found).toHaveBeenCalledTimes(1)
  })
})
