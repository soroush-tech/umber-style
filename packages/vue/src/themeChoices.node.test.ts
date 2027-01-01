// @vitest-environment node
import { createSSRApp, defineComponent, h, Suspense } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createStyle } from './createStyle'
import { useSwitchTheme } from './useSwitchTheme'
import { withChoices } from './vitest.choices'

const light = { palette: { text: '#111111' } }
const themes = { light, dark: { palette: { text: '#eeeeee' } } }

describe('two server renders at the same time', () => {
  it('each show the choice of their own request', async () => {
    const { ThemeProvider } = createStyle(light, { prefix: 'two' })
    const Name = defineComponent({
      setup() {
        const [name] = useSwitchTheme('panel')
        return () => h('i', `name:${name.value}`)
      },
    })
    /** One request with `choice`, whose render waits for `open` before its panel. */
    const request = (choice: string) => {
      let open = () => {}
      const wait = new Promise<void>((resolve) => (open = resolve))
      const Gate = defineComponent({
        async setup() {
          await wait
          return () =>
            h(
              ThemeProvider,
              { themes, defaultTheme: 'light', switchKey: 'panel' },
              { default: () => h(Name) }
            )
        },
      })
      const Page = defineComponent({
        setup: () => () =>
          h(
            ThemeProvider,
            { themes, defaultTheme: 'light' },
            { default: () => h(Suspense, null, { default: () => h(Gate) }) }
          ),
      })
      const page = withChoices({ 'umber-theme%3Apanel': choice }, Page)
      return { open, html: renderToString(createSSRApp(page)) }
    }
    const first = request('dark')
    const second = request('light')
    second.open()
    first.open()
    expect(await first.html).toContain('name:dark')
    expect(await second.html).toContain('name:light')
  })
})
