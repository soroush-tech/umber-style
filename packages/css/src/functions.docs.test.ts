import { createCache, createEngine, createMemorySheet, type StyleObject } from '@umber-style/core'
import createInstance from './createInstance'

// The examples of the reference pages of this package, each over an instance of its own.
const make = () => createInstance({ sheet: createMemorySheet() })

describe('the examples of css.docs.md', () => {
  it('one style object', () => {
    const { css, sheet } = make()
    const card = css({ padding: 8, '&:hover': { opacity: 0.9 } })
    // card is 'css-18abfvh'
    // sheet.rules is ['.css-18abfvh{padding:8px;}', '.css-18abfvh:hover{opacity:0.9;}']
    expect(card).toBe('css-18abfvh')
    expect(sheet.rules).toEqual(['.css-18abfvh{padding:8px;}', '.css-18abfvh:hover{opacity:0.9;}'])
  })

  it('lists, class names and merging', () => {
    const { css } = make()
    const name = css({ color: 'red' })
    css('app-card', { color: 'red' }, 'is-open') // `app-card is-open ${name}`
    css('app-card') // 'app-card'

    const base = css({ color: 'red', margin: 0 })
    css(base, { color: 'blue' }) // the class of { margin: 0, color: 'blue' }
    expect(css(base, { color: 'blue' })).toBe(css({ margin: 0, color: 'blue' }))
    expect(name).toMatch(/^css-/)
  })

  it('CSS text', () => {
    const { css } = make()
    css('color: red; &:hover { opacity: 0.5; }') // the class of { color: 'red', '&:hover': { opacity: '0.5' } }

    const base = css({ margin: 0, color: 'black' })
    css(base, 'color: red; padding: 4px;', { padding: 8 }, 'app-card')
    // `app-card ${the class of { margin: 0, color: 'red', padding: 8 }}`
    expect(css(base, 'color: red; padding: 4px;', { padding: 8 })).toBe(
      css({ margin: 0, color: 'red', padding: 8 })
    )
  })

  it('the tagged template', () => {
    const { css } = make()
    const color = 'red'
    const tagged = css`
      color: ${color};
      &:hover {
        opacity: 0.5;
      }
    `
    // the class of { color: 'red', '&:hover': { opacity: '0.5' } }
    expect(tagged).toMatch(/^css-/)
  })

  it('an interpolation between declarations', () => {
    const { css, sheet } = make()
    const base = css({ margin: 0 })
    const extra = { padding: 4 }
    const merged = css`
      ${base};
      ${extra};
      color: blue;
    `
    // the class of { margin: 0, padding: 4, color: 'blue' }
    expect(sheet.rules.join('')).toContain(`.${merged}{`)
  })
})

describe('the example of cx.docs.md', () => {
  it('merges', () => {
    const { css, cx } = make()
    const card = css({ padding: 8, color: 'black' })
    const active = css({ color: 'red' })
    cx(card, active) // the class of { padding: 8, color: 'red' }
    cx('app', card, 'open', active) // `app open ${the class of { padding: 8, color: 'red' }}`
    cx([card, [null, { [active]: true, hidden: false }]], undefined, false, '') // as cx(card, active)
    cx({ app: 1, other: 0 }, ['open']) // 'app open'
    expect(cx(card, active)).toBe(css({ padding: 8, color: 'red' }))
  })
})

describe('the examples of keyframes.docs.md', () => {
  it('gives one name for the same steps', () => {
    const { keyframes, sheet } = make()
    const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
    // fade is 'keyframes-<hash>'
    // sheet.rules is [`@keyframes ${fade}{0%{opacity:0;}100%{opacity:1;}}`]

    const to = 1
    const same = keyframes`
      from { opacity: 0; }
      to { opacity: ${to}; }
    ` // the same name
    expect(same).toBe(fade)
    expect(sheet.rules).toEqual([`@keyframes ${fade}{0%{opacity:0;}100%{opacity:1;}}`])
  })

  it('writes the rule in the cache that uses the name', () => {
    const { keyframes } = make()
    const { css, sheet } = make()
    const spin = keyframes({ to: { transform: 'rotate(360deg)' } }) // in one instance
    const name = css({ animation: `${spin} 1s linear infinite` }) // in another
    // the other's sheet.rules is
    // [`@keyframes ${spin}{100%{transform:rotate(360deg);}}`, `.${name}{animation:${spin} 1s linear infinite;}`]
    expect(sheet.rules).toEqual([
      `@keyframes ${spin}{100%{transform:rotate(360deg);}}`,
      `.${name}{animation:${spin} 1s linear infinite;}`,
    ])
  })
})

describe('the example of injectGlobal.docs.md', () => {
  it('writes global rules', () => {
    const { injectGlobal, sheet } = make()
    injectGlobal({ body: { margin: 0 }, '@media (min-width: 40em)': { html: { fontSize: 18 } } })
    // sheet.rules is ['body{margin:0;}', '@media (min-width: 40em){html{font-size:18px;}}']

    const margin = 0
    void injectGlobal`
      body { margin: ${margin}; }
    `
    expect(sheet.rules[0]).toBe('body{margin:0;}')
  })
})

describe('the examples of instance.docs.md', () => {
  it('reads and merges the classes of a string', () => {
    const { css, getRegisteredStyles, merge } = make()
    const first = css({ color: 'red' })
    const second = css({ margin: 0 })
    const styles: StyleObject[] = []
    getRegisteredStyles(styles, ` app  ${first} open ${second}`) // 'app open '
    // styles is [{ color: 'red' }, { margin: 0 }]

    merge(`${first} app ${second}`) // `app ${the class of { color: 'red', margin: 0 }}`
    merge(`app ${first}`) // `app ${first}`
    expect(styles).toEqual([{ color: 'red' }, { margin: 0 }])
  })

  it('empties the cache', () => {
    const { css, sheet, cache, flush } = make()
    const name = css({ margin: 2 })
    flush()
    // sheet.rules is [], cache.registered.size is 0
    const again = css({ margin: 2 }) // name again, and sheet.rules is ['.css-...{margin:2px;}']
    expect(again).toBe(name)
    expect(sheet.rules).toHaveLength(1)
    expect(cache.registered.size).toBe(1)
  })
})

describe('the examples of createInstance.docs.md', () => {
  it('with cascade layers', () => {
    const layered = createInstance({ key: 'l', sheet: createMemorySheet(), hasLayers: true })
    const name = layered.css({ color: 'red' })
    // layered.sheet.rules is ['@layer l-theme,l-global,l-components,l-overrides;', `@layer l-components{.${name}{color:red;}}`]
    expect(layered.sheet.rules).toHaveLength(2)
    expect(layered.sheet.rules[1]).toContain(name)
  })

  it('an engine and an instance over one cache', () => {
    const sheet = createMemorySheet()
    const shared = createCache({ prefix: 'shared', sheet })
    const engine = createEngine({ space: [0, 4] }, { cache: shared })
    const instance = createInstance({ cache: shared, sheet })
    const fromEngine = engine.css({ padding: engine.refs.space[1] })
    const name = instance.css(fromEngine, { margin: 0 })
    // shared.extract().css holds `.${name}{padding:var(--shared-space-1);margin:0;}`
    expect(shared.extract().css).toContain(`.${name}{padding:var(--shared-space-1);margin:0;}`)
  })
})
