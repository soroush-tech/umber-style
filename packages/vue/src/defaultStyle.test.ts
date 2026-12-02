import { createApp, defineComponent, h, type Component } from 'vue'
import { createCache, createLazyEngine, createMemorySheet, isSheetEntry } from '@umber-style/core'
import { expectTypeOf } from 'vitest'
import { createDefaultStyle } from './defaultStyle'
import { resetForTests } from './testing'

// The shape of the theme that these tests give the default style, in the core's module: every binding
// shares it.
const light = { palette: { primary: '#0000ff' }, space: { small: 4 } }
type AppTheme = typeof light

declare module '@umber-style/core' {
  interface Theme extends AppTheme {}
}

// And in the binding's module, for Vue alone: the binding's `Theme` extends the core's, so it has both.
// The member is optional so that the themes of the other tests, which give the core's members only,
// still compile.
declare module '@umber-style/vue' {
  interface Theme {
    radii?: { card: number }
  }
}

function setup() {
  const sheet = createMemorySheet()
  const style = createDefaultStyle()
  style.configure({ prefix: 'd', cache: createCache({ hasLayers: false, prefix: 'd', sheet }) })
  const ruleOf = (className: string) =>
    sheet.rules.find((rule) => rule.startsWith(`.${className}{`))
  return { ...style, sheet, ruleOf }
}

function mount(component: Component) {
  const element = document.createElement('div')
  createApp(component).mount(element)
  return element
}

describe('the default style', () => {
  it('has useStyleValue, a value named after the prefix of its cache', () => {
    const { useStyleValue } = setup()
    const element = mount(
      defineComponent({
        setup() {
          const value = useStyleValue(3, 'px')
          return () => h('i', String(value))
        },
      })
    )
    expect(element.textContent).toMatch(/^var\(--d-value-\w+, 3px\)$/)
  })

  it('makes keyframes and global styles before configure, and writes them through Global with no theme', () => {
    const style = createDefaultStyle()
    const fade = style.keyframes({ from: { opacity: 0 } }, { label: 'fade' })
    const reset = style.globalStyles({ body: { margin: 0, animation: `${fade} 1s` } })
    const sheet = createMemorySheet()
    style.configure({ prefix: 'k', cache: createCache({ hasLayers: false, prefix: 'k', sheet }) })
    expect(style.getEngine().hasTheme).toBe(false)
    const app = createApp(() => h(style.Global, { styles: reset }))
    app.mount(document.createElement('div'))
    const keyframesRule = `@keyframes ${fade}{0%{opacity:0;}}`
    expect(sheet.rules).toEqual([keyframesRule, `body{margin:0;animation:${fade} 1s;}`])
    app.unmount()
    expect(sheet.rules).toEqual([keyframesRule])
  })

  it('types the theme with the members of both modules', () => {
    const { useTheme, styled } = createDefaultStyle()
    expectTypeOf<
      ReturnType<typeof useTheme>['value']['palette']['primary']
    >().toEqualTypeOf<string>()
    expectTypeOf<ReturnType<typeof useTheme>['value']['radii']>().toEqualTypeOf<
      { card: number } | undefined
    >()
    const Box = styled('div')(({ theme }) => {
      expectTypeOf(theme.radii).toEqualTypeOf<{ card: `var(--${string})` } | undefined>()
      expectTypeOf(theme.space.small).toEqualTypeOf<`var(--${string})`>()
      return { color: theme.palette.primary }
    })
    expect(Box).toBeTypeOf('function')
  })

  it('makes css() values before configure, with the options given later', () => {
    const style = createDefaultStyle()
    const card = style.css({ padding: 8 })
    const loud = style.css(card, { color: 'red' })
    const sheet = createMemorySheet()
    style.configure({
      prefix: 'late',
      cache: createCache({ hasLayers: false, prefix: 'late', sheet }),
    })
    expect(isSheetEntry(loud)).toBe(true)
    const Box = style.styled('div')({ margin: 0 })
    const root = mount(() => h(Box, { style: [loud, { opacity: 1 }] }))
    const className = (root.firstElementChild as HTMLElement).className
    expect(sheet.rules).toContain(`.${className}{margin:0;padding:8px;color:red;opacity:1;}`)
    expect(String(card)).toMatch(/^late-/)
  })

  it('lets styled run before any theme, and takes the tokens from the first provider', () => {
    const { styled, ThemeProvider, getEngine, ruleOf } = setup()
    const Button = styled('button', { name: 'Button' })(({ theme }) => ({
      color: theme.palette.primary,
    }))
    expect(getEngine().hasTheme).toBe(false)
    const root = mount(() => h(ThemeProvider, { theme: light, class: 'mine' }, () => h(Button)))
    expect(getEngine().baseTheme).toBe(light)
    const button = root.querySelector('button') as HTMLElement
    expect(ruleOf(button.className)).toBe(`.${button.className}{color:var(--d-palette-primary);}`)
    // The outermost provider renders no element, so a class given to it goes nowhere.
    expect(root.firstElementChild).toBe(button)
    expect(root.querySelector('.mine')).toBeNull()
  })

  it('gives a function style an empty theme before any theme, so reading a token throws', () => {
    const { styled } = setup()
    const Button = styled('button')(({ theme }) => ({ color: theme.palette.primary }))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(() => mount(() => h(Button))).toThrow(TypeError)
    warn.mockRestore()
  })

  it('has useTheme read the theme of configure, and throw from configure once used', () => {
    const { configure, useTheme, getEngine } = createDefaultStyle()
    configure({ theme: light })
    let seen: unknown
    mount(
      defineComponent({
        setup() {
          seen = useTheme().value
          return () => null
        },
      })
    )
    expect(seen).toBe(light)
    expect(getEngine().hasTheme).toBe(true)
    expect(() => configure({ prefix: 'late' })).toThrow('configure was already called.')
    resetForTests()
    const used = createDefaultStyle()
    used.getEngine()
    expect(() => used.configure({ prefix: 'late' })).toThrow('before the default style is used')
  })

  it('shares the engine it is configured with', () => {
    const engine = createLazyEngine({
      prefix: 's',
      cache: createCache({ hasLayers: false, prefix: 's', sheet: createMemorySheet() }),
    })
    const first = createDefaultStyle()
    first.configure({ engine, theme: light })
    // The options are the program's: a second style reads them without a configure of its own.
    const second = createDefaultStyle()
    expect(first.getEngine()).toBe(engine)
    expect(second.getEngine()).toBe(engine)
    expect(first.themeClass({ space: { small: 1 } })).toBe(
      second.themeClass({ space: { small: 1 } })
    )
  })

  it('has a sheet, useStyle, apply and themeClass', () => {
    const { StyleSheet, useStyle, apply, themeClass, when, whenScheme, getEngine, ruleOf } = setup()
    getEngine().setTheme(light)
    const classes = useStyle(
      StyleSheet.create((theme) => ({ box: { color: theme.palette.primary } }))
    )
    expect(ruleOf(classes.box.className)).toBe(
      `.${classes.box.className}{color:var(--d-palette-primary);}`
    )
    expect(apply(classes.box)).toEqual({ class: classes.box.className })
    expect(themeClass(light, 'dark')).toMatch(/^d-theme-[a-z0-9]+ d-boundary d-scheme-dark$/)
    expect(when(light)).toBe(`@theme ${getEngine().themeId(light)}`)
    expect(whenScheme('light')).toBe('@scheme light')
  })
})
