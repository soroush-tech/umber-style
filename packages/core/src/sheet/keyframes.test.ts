import { alpha, DEFAULT_SCOPING, markValue } from '../style'
import { multiply } from '../style/calc'
import {
  createKeyframesRules,
  findAnimationNames,
  isKeyframesName,
  keyframes,
  readKeyframesSteps,
} from './keyframes'

interface StandInTheme {
  palette: { muted: string; other: string }
  space: number[]
  deep: { a: { b: string } }
}

const NO_THEME = () => {
  throw new Error('no theme')
}

/** The rule of `name`, with `theme` for steps that are a function of it. */
const ruleOf = (
  name: string,
  theme: unknown = undefined,
  hasColorFallbacks = true,
  hasValueRepair = false
) =>
  createKeyframesRules(name, () => theme, {
    hasColorFallbacks,
    hasValueRepair,
    scoping: DEFAULT_SCOPING,
  }).rules.join('')

/** The compile options of a cache made with the defaults. */
const PLAIN = { hasColorFallbacks: true, hasValueRepair: false, scoping: DEFAULT_SCOPING }

describe('keyframes', () => {
  it('returns <label>-<hash> at once, and the same name for the same steps', () => {
    const name = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
    expect(name).toMatch(/^keyframes-[0-9a-z]+$/)
    expect(keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })).toBe(name)
    expect(keyframes({ from: { opacity: 0 }, to: { opacity: 0.5 } })).not.toBe(name)
    expect(isKeyframesName(name)).toBe(true)
    expect(isKeyframesName('keyframes-unknown')).toBe(false)
  })

  it('reads the steps of a name as they were given, and nothing for a name it did not return', () => {
    const steps = { from: { opacity: 0 }, '50%, 75%': { opacity: 0.5 } }
    const themed = (theme: { palette: { muted: string } }) => ({
      to: { color: theme.palette.muted },
    })
    expect(readKeyframesSteps(keyframes(steps, { label: 'read' }))).toBe(steps)
    expect(readKeyframesSteps(keyframes(themed, { label: 'read' }))).toBe(themed)
    expect(readKeyframesSteps('read-unknown')).toBeUndefined()
  })

  it('reads a tagged template as steps, and gives the name of the equal object', () => {
    const name = keyframes`
      from { opacity: 0; }
      to { opacity: ${1}; }
    `
    expect(name).toBe(keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }))
  })

  it('calls a function of a tagged template with { theme }, as steps of a function of the theme', () => {
    const name = keyframes<{ palette: { muted: string } }>`
      to { color: ${({ theme }) => theme.palette.muted}; }
    `
    expect(name).toBe(
      keyframes((theme: { palette: { muted: string } }) => ({ to: { color: theme.palette.muted } }))
    )
    expect(ruleOf(name, { palette: { muted: 'var(--m)' } })).toBe(
      `@keyframes ${name}{100%{color:var(--m);}}`
    )
  })

  it('takes a label for the first part, and hashes the steps alone', () => {
    const steps = { to: { transform: 'rotate(360deg)' } }
    const plain = keyframes(steps)
    const spin = keyframes(steps, { label: 'spin' })
    expect(spin).toBe(`spin-${plain.slice('keyframes-'.length)}`)
    expect(keyframes(steps, { label: 'Fade_in-2' })).toMatch(/^Fade_in-2-/)
  })

  it('names the steps after normalising them: from and to, a comma list and an order are the same steps', () => {
    const name = keyframes({ from: { opacity: 1 }, '50%': { opacity: 0.4 }, to: { opacity: 1 } })
    expect(keyframes({ '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.4 } })).toBe(name)
    expect(
      keyframes({ '100%': { opacity: 1 }, '50%': { opacity: 0.4 }, '0%': { opacity: 1 } })
    ).toBe(name)
  })

  it('names steps that are a function of the theme by the tokens they read, not by their values', () => {
    const muted = keyframes((theme: StandInTheme) => ({ from: { color: theme.palette.muted } }))
    expect(keyframes((theme: StandInTheme) => ({ from: { color: theme.palette.muted } }))).toBe(
      muted
    )
    expect(keyframes((theme: StandInTheme) => ({ from: { color: theme.palette.other } }))).not.toBe(
      muted
    )
    // The text of a path is not mistaken for the token.
    expect(keyframes({ from: { color: 'palette.muted' } })).not.toBe(muted)
  })

  it('gives a function a stand-in whose every read, at any depth and by array index, is its path as text', () => {
    const seen: string[] = []
    keyframes((theme: StandInTheme) => {
      seen.push(String(theme.deep.a.b), `${theme.space[2]}px`, String(theme))
      return { to: { opacity: 0.11 } }
    })
    expect(seen).toEqual(['deep.a.b', 'space.2px', ''])
    const stand = keyframes((theme: StandInTheme) => ({
      to: { margin: theme.space[1], color: [theme.palette.muted, 'red'] },
    }))
    expect(ruleOf(stand, { space: [0, 'var(--s-1)'], palette: { muted: 'var(--p-m)' } })).toBe(
      `@keyframes ${stand}{100%{margin:var(--s-1);color:var(--p-m);color:red;}}`
    )
  })

  it('reads nothing of a symbol of the stand-in', () => {
    let iterator: unknown = 'unread'
    keyframes((theme: StandInTheme) => {
      iterator = (theme.palette as unknown as Record<symbol, unknown>)[Symbol.iterator]
      return { to: { opacity: 0.12 } }
    })
    expect(iterator).toBeUndefined()
  })

  it('throws a TypeError that names a nested style in a step: a selector or an at-rule', () => {
    expect(() => keyframes({ from: { opacity: 0, '&:hover': { opacity: 1 } } as never })).toThrow(
      new TypeError(
        'keyframes(): the step "from" holds "&:hover", a nested style (a selector or an at-rule). A step is flat: it holds declarations only.'
      )
    )
    expect(() =>
      keyframes({ '50%': { '@media (min-width: 1px)': { opacity: 1 } } as never })
    ).toThrow(/the step "50%" holds "@media \(min-width: 1px\)"/)
  })

  it('takes a marked value, but not one that composes with other styles or runs code in the browser', () => {
    const handler = { name: 'x', declaration: () => undefined }
    expect(keyframes({ to: { left: markValue('x', { a: 1 }) as never } })).toMatch(/^keyframes-/)
    expect(keyframes({ to: { left: markValue('x', { a: 1 }, handler) as never } })).toMatch(
      /^keyframes-/
    )
    const composing = markValue('x', { a: 1 }, undefined, { finish: (merged) => merged })
    const running = markValue('x', { a: 1 }, { ...handler, hasBrowserEffect: true })
    for (const value of [composing, running]) {
      expect(() => keyframes({ to: { left: value as never } })).toThrow(
        'holds "left", a nested style'
      )
    }
  })

  it('throws a TypeError for a key that is not a step, and for steps that are not objects', () => {
    for (const key of ['hover', '50', '101%', '-5%', 'from, middle', 'entry 10%']) {
      expect(() => keyframes({ [key]: { opacity: 0 } })).toThrow(
        new TypeError(
          `keyframes(): "${key}" is not a step: use from, to, a percentage from 0% to 100%, or a comma list of them.`
        )
      )
    }
    expect(() => keyframes({ from: 'opacity: 0' as never })).toThrow(
      new TypeError('keyframes(): the step "from" must be an object of declarations.')
    )
    expect(() => keyframes({ from: null as never })).toThrow(/the step "from" must be an object/)
    expect(() => keyframes(null as never)).toThrow(
      new TypeError('keyframes(): the steps must be an object, or a function that returns one.')
    )
    expect(() => keyframes((() => 'x') as never)).toThrow(/the steps must be an object/)
  })

  describe('the array of blocks', () => {
    it('writes each block at its offset in percent, sorted, with its easing and composition as properties', () => {
      const name = keyframes(
        [
          { offset: 1, opacity: 1 },
          { offset: 0, opacity: 0, easing: 'ease-in', composition: 'add' },
          { offset: 0.07, opacity: 0.5 },
          { offset: 0.335, opacity: 0.6, composition: 'accumulate' },
        ],
        { label: 'blocks' }
      )
      expect(ruleOf(name)).toBe(
        `@keyframes ${name}{0%{opacity:0;animation-timing-function:ease-in;animation-composition:add;}7%{opacity:0.5;}33.5%{opacity:0.6;animation-composition:accumulate;}100%{opacity:1;}}`
      )
    })

    it('writes two blocks of one offset as two blocks, in the order given, and does not merge them', () => {
      const name = keyframes(
        [
          { offset: 0.5, opacity: 0.2 },
          { offset: 0, opacity: 0 },
          { offset: 0.5, color: 'red', easing: 'linear' },
        ],
        { label: 'twice' }
      )
      expect(ruleOf(name)).toBe(
        `@keyframes ${name}{0%{opacity:0;}50%{opacity:0.2;}50%{color:red;animation-timing-function:linear;}}`
      )
      const reversed = keyframes([
        { offset: 0.5, color: 'red', easing: 'linear' },
        { offset: 0.5, opacity: 0.2 },
      ])
      expect(ruleOf(reversed)).toBe(
        `@keyframes ${reversed}{50%{color:red;animation-timing-function:linear;}50%{opacity:0.2;}}`
      )
    })

    it('gives the name of the equal steps of the object form, when no offset is shared', () => {
      const name = keyframes({ from: { opacity: 0 }, '50%': { opacity: 0.5 }, to: { opacity: 1 } })
      expect(
        keyframes([
          { offset: 1, opacity: 1 },
          { offset: 0.5, opacity: 0.5 },
          { offset: 0, opacity: 0 },
        ])
      ).toBe(name)
    })

    it('takes a function of the theme that returns blocks, named by the tokens it reads', () => {
      const themed = (theme: StandInTheme) => [
        { offset: 0, color: theme.palette.muted },
        { offset: 0, color: theme.palette.other },
      ]
      const name = keyframes(themed)
      expect(keyframes(themed)).toBe(name)
      expect(ruleOf(name, { palette: { muted: 'var(--m)', other: 'var(--o)' } })).toBe(
        `@keyframes ${name}{0%{color:var(--m);}0%{color:var(--o);}}`
      )
      expect(readKeyframesSteps(name)).toBe(themed)
    })

    it('registers the blocks as given and writes them under each condition of the plugins', () => {
      const blocks = [{ offset: 0, opacity: 0 }]
      const name = keyframes(blocks)
      expect(readKeyframesSteps(name)).toBe(blocks)
      expect(
        createKeyframesRules(name, NO_THEME, { ...PLAIN, plugins: [] }).rules.join('')
      ).toContain('0%{opacity:0;}')
    })

    it('keeps the label verbatim and ends the name in a hash of base 36 with no hyphen', () => {
      for (const label of ['pulse', 'Fade_in-2', 'a-b-c', '_x']) {
        const name = keyframes([{ offset: 0, opacity: 0.31 }], { label })
        const hash = name.slice(name.lastIndexOf('-') + 1)
        expect(name.slice(0, name.lastIndexOf('-'))).toBe(label)
        expect(hash).toMatch(/^[0-9a-z]+$/)
        expect(name).toBe(`${label}-${hash}`)
        // The same steps give the same name, whatever the form.
        expect(keyframes({ from: { opacity: 0.31 } }, { label })).toBe(name)
      }
    })

    it('throws a TypeError for an offset that is not a number from 0 to 1, a block that is not an object, and an easing or composition that is not valid', () => {
      for (const offset of [-0.1, 1.1, Number.NaN, '50%', undefined, null]) {
        expect(() => keyframes([{ offset, opacity: 0 } as never])).toThrow(
          new TypeError(
            `keyframes(): the block 0 has the offset ${String(offset)}: an offset is a number from 0 to 1.`
          )
        )
      }
      expect(() => keyframes([{ offset: 0 }, null as never])).toThrow(
        new TypeError('keyframes(): the block 1 must be an object with an offset.')
      )
      expect(() => keyframes([{ offset: 0, easing: 3 } as never])).toThrow(
        new TypeError('keyframes(): the easing of the block 0 must be a string.')
      )
      expect(() => keyframes([{ offset: 0, composition: 'merge' } as never])).toThrow(
        new TypeError(
          'keyframes(): the composition of the block 0 must be replace, add or accumulate.'
        )
      )
    })

    it('throws a TypeError for a nested style in a block', () => {
      expect(() => keyframes([{ offset: 0.5, '&:hover': { opacity: 1 } } as never])).toThrow(
        new TypeError(
          'keyframes(): the step "0.5" holds "&:hover", a nested style (a selector or an at-rule). A step is flat: it holds declarations only.'
        )
      )
    })
  })

  it('throws a TypeError for a label that is not an identifier', () => {
    for (const label of ['', 'two words', '1st', '-x', 'a.b']) {
      expect(() => keyframes({ to: { opacity: 1 } }, { label })).toThrow(
        new TypeError(
          `keyframes(): the label "${label}" is not an identifier: use letters, digits, '-' and '_', not starting with a digit or '-'.`
        )
      )
    }
  })

  it('names steps that compute with a token, by the token: the helpers take the stand-in as its path', () => {
    const double = keyframes((theme: StandInTheme) => ({
      from: { margin: multiply(theme.space[1], 2) },
    }))
    const triple = keyframes((theme: StandInTheme) => ({
      from: { margin: multiply(theme.space[1], 3) },
    }))
    const other = keyframes((theme: StandInTheme) => ({
      from: { margin: multiply(theme.space[2], 2) },
    }))
    expect(new Set([double, triple, other]).size).toBe(3)
    const faded = keyframes((theme: StandInTheme) => ({
      from: { color: alpha(theme.palette.muted, 0.5) },
    }))
    expect(
      ruleOf(faded, { palette: { muted: 'var(--u-m)' } }).startsWith(
        `@keyframes ${faded}{0%{color:var(--u-m);color:color-mix(in srgb, var(--u-m) 50%`
      )
    ).toBe(true)
  })
})

describe('createKeyframesRules', () => {
  it('sorts the steps, expands comma lists, and writes from and to as 0% and 100%', () => {
    const name = keyframes({
      to: { opacity: 1 },
      '25%, 75%': { opacity: 0.5 },
      from: { opacity: 0 },
    })
    expect(ruleOf(name)).toBe(
      `@keyframes ${name}{0%{opacity:0;}25%{opacity:0.5;}75%{opacity:0.5;}100%{opacity:1;}}`
    )
  })

  it('merges the steps of one offset, the later one winning, and keeps fractions', () => {
    const name = keyframes({
      '0%, 100%': { opacity: 1, color: 'red' },
      to: { opacity: 0 },
      '33.5%': { top: 0 },
      '.5%': { top: 1 },
    })
    expect(ruleOf(name)).toBe(
      `@keyframes ${name}{0%{opacity:1;color:red;}0.5%{top:1px;}33.5%{top:0;}100%{color:red;opacity:0;}}`
    )
  })

  it('writes declarations as a class does: kebab-case, units, times, fallback lists, alpha() with or without its fallback', () => {
    const name = keyframes({
      from: {
        backgroundColor: alpha('#ff0000', 0.5),
        marginTop: 4,
        animationDelay: 0,
        width: ['100%', 'stretch'],
        '--x': 2,
        color: undefined,
      },
    })
    expect(ruleOf(name)).toBe(
      `@keyframes ${name}{0%{background-color:rgba(255, 0, 0, 0.5);background-color:color-mix(in srgb, #ff0000 50%, transparent);margin-top:4px;animation-delay:0ms;width:100%;width:stretch;--x:2;}}`
    )
    expect(ruleOf(name, undefined, false)).toContain(
      '0%{background-color:color-mix(in srgb, #ff0000 50%, transparent);margin-top'
    )
  })

  it('rewrites the string forms of token maths with hasValueRepair', () => {
    const name = keyframes({ to: { transitionDelay: 'var(--x)s' } })
    expect(ruleOf(name, undefined, true, true)).toBe(
      `@keyframes ${name}{100%{transition-delay:calc(var(--x) * 1s);}}`
    )
    expect(ruleOf(name)).toBe(`@keyframes ${name}{100%{transition-delay:var(--x)s;}}`)
  })

  it('leaves out a step that declares nothing', () => {
    const name = keyframes({ from: {}, to: { opacity: 1 } })
    expect(ruleOf(name)).toBe(`@keyframes ${name}{100%{opacity:1;}}`)
  })

  it('reads the theme only for steps that are a function of it, and only then', () => {
    const plain = keyframes({ to: { opacity: 0.25 } })
    expect(createKeyframesRules(plain, NO_THEME, PLAIN).rules).toEqual([
      `@keyframes ${plain}{100%{opacity:0.25;}}`,
    ])
    const themed = keyframes((theme: StandInTheme) => ({ to: { color: theme.palette.muted } }))
    expect(() => createKeyframesRules(themed, NO_THEME, PLAIN)).toThrow('no theme')
    expect(ruleOf(themed, { palette: { muted: 'var(--u-palette-muted)' } })).toBe(
      `@keyframes ${themed}{100%{color:var(--u-palette-muted);}}`
    )
  })
})

describe('findAnimationNames', () => {
  const spin = keyframes({ to: { transform: 'rotate(360deg)' } }, { label: 'spin' })
  const fade = keyframes({ from: { opacity: 0 } }, { label: 'fade' })

  it('finds a name in the shorthand, past the commas of cubic-bezier() and a delay', () => {
    expect(
      findAnimationNames([
        `.a{animation:${spin} 1s cubic-bezier(0.1, 0.7, 1, 0.1) 200ms infinite;}`,
      ])
    ).toEqual([spin])
  })

  it('finds each name of a list, in the shorthand and in animation-name, once', () => {
    expect(findAnimationNames([`.a{animation:${spin} 1s,${fade} 2s ease-in;}`])).toEqual([
      spin,
      fade,
    ])
    expect(
      findAnimationNames([
        `.a{color:red;animation-name:${fade}, ${spin};}`,
        `.a:hover{animation-name:${fade};}`,
      ])
    ).toEqual([fade, spin])
  })

  it('finds names in nested selectors and at-rules', () => {
    expect(
      findAnimationNames([
        '.a{color:red;}',
        `.a:hover{animation:${spin} 1s;}`,
        `@media (min-width: 600px){.a{animation-name:${fade};}}`,
      ])
    ).toEqual([spin, fade])
  })

  it('matches whole identifiers only', () => {
    expect(
      findAnimationNames([
        `.a{animation:${spin}ner 1s,x${spin} 1s,${spin}-2 1s;animation-name:${fade}_b;}`,
      ])
    ).toEqual([])
  })

  it('looks at animation and animation-name only, and passes other names through', () => {
    expect(
      findAnimationNames([
        `.a{--animation:${spin};-webkit-animation:${spin} 1s;animation-duration:1s;content:"${fade}";}`,
        `.a{transition:animation 1s;will-change:animation;animation:app-own 1s;}`,
      ])
    ).toEqual([])
  })

  it(
    'ends a value with no closing ; at the end of the rule, and returns',
    { timeout: 1000 },
    () => {
      expect(findAnimationNames([`.a{animation:${spin}}`, `.b{animation-name:${fade}`])).toEqual([
        spin,
        fade,
      ])
    }
  )
})
