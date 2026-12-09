import { at, createCache, createEngine, createMemorySheet } from '@umber-style/core'
import { createApp, createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { bindEngine } from './createStyle'

const light = { palette: { primary: '#0000ff' } }
const dark = { palette: { primary: '#8888ff' } }
const GUARD = ':where(:not([data-theme],[data-theme] *))'

function setup() {
  const sheet = createMemorySheet()
  const engine = createEngine(light, { prefix: 'v', cache: createCache({ prefix: 'v', sheet }) })
  const { styled, ThemeProvider, when, whenScheme } = bindEngine(engine)
  const Card = styled('div')({
    opacity: 1,
    ...at(when('light'), { opacity: 0.5 }),
    ...at(whenScheme('dark'), { boxShadow: 'none' }),
  })
  const App = () =>
    h(ThemeProvider, { themes: { light, dark }, defaultTheme: 'light' }, () => h(Card))
  return { sheet, App }
}

/** The attribute rules that a card under a provider with themes has, as text. */
function expectAttributeRules(rules: readonly string[], card: string) {
  expect(rules).toContain(
    `@layer v-components{@scope ([data-theme="light"]) to ([data-theme]){.${card}{opacity:0.5;}}}`
  )
  expect(rules).toContain(`@layer v-components{.${card}${GUARD}{opacity:0.5;}}`)
  expect(rules).toContain(
    `@layer v-components{@scope ([data-theme="dark"]) to (.v-scheme-light,.v-scheme-dark,[data-theme]){.${card}{box-shadow:none;}}}`
  )
}

describe('theme conditions under a provider with themes in Vue', () => {
  it('registers the set in setup, so a style compiled below it has the attribute rules', () => {
    const { sheet, App } = setup()
    const root = document.createElement('div')
    createApp(App).mount(root)
    expectAttributeRules(sheet.rules, (root.firstElementChild as Element).className)
  })

  it('has them on a server render too', async () => {
    const { sheet, App } = setup()
    const html = await renderToString(createSSRApp(App))
    const card = /class="([^"]+)"/.exec(html)?.[1] as string
    expectAttributeRules(sheet.rules, card)
  })
})
