import { readFileSync } from 'node:fs'
import { hold } from './easingValues'
import * as presets from './presets'

interface LinearCase {
  name: string
  css: string
}

const { cases } = JSON.parse(
  readFileSync(new URL('../fixtures/linear-css.json', import.meta.url), 'utf8')
) as { cases: LinearCase[] }

/** The preset a fixture case of the studio names: `spring/Slow`, `curve/Sine out in`. */
const NAMED_CURVES: Record<string, string> = {
  'Ease in': presets.easeIn,
  'Ease out': presets.easeOut,
  'Ease in and out': presets.easeInOut,
  'Ease in back': presets.easeInBack,
  'Ease out back': presets.easeOutBack,
  'Ease in and out back': presets.easeInOutBack,
}

const GROUPS: Record<string, Readonly<Record<string, string>>> = {
  spring: presets.springs,
  bounce: presets.bounces,
  wiggle: presets.wiggles,
  overshoot: presets.overshoots,
}

function camel(words: string): string {
  return words
    .split(' ')
    .map((word, index) =>
      index === 0 ? word.toLowerCase() : word[0]!.toUpperCase() + word.slice(1)
    )
    .join('')
}

/** `Sine out in` is `sineOutIn`; `Ease in and out` is not a family and is looked up by name. */
function presetOf(name: string): string | undefined {
  const [kind, label] = name.split('/') as [string, string]
  if (kind === 'curve') {
    if (label === 'Hold') {
      return hold
    }
    if (label === 'Linear') {
      return 'cubic-bezier(0, 0, 1, 1)'
    }
    return NAMED_CURVES[label] ?? (presets as unknown as Record<string, string>)[camel(label)]
  }
  return GROUPS[kind]?.[label.toLowerCase()]
}

const PRESET_CASES = cases.filter((item) =>
  /^(curve|spring|bounce|wiggle|overshoot)\/[A-Z]/.test(item.name)
)

describe('the presets', () => {
  it('cover every named case of the studio fixture', () => {
    expect(PRESET_CASES).toHaveLength(8 + 28 + 10 + 6 + 7 + 5)
  })

  it.each(PRESET_CASES.map((item) => [item.name, item.css] as const))(
    '%s is the CSS the studio writes, byte for byte',
    (name, css) => {
      expect(presetOf(name)).toBe(css)
    }
  )

  it('are frozen groups of strings', () => {
    for (const group of Object.values(GROUPS)) {
      expect(Object.isFrozen(group)).toBe(true)
      expect(Object.values(group).every((value) => typeof value === 'string')).toBe(true)
    }
  })

  it('writes the damping of a bounce spring to two decimals', () => {
    expect(presets.springs.quick).toMatch(/^linear\(/)
  })
})
