// The examples of the reference pages (`*.docs.md`) of the Vue binding, one region each.
import { createEngine } from '@umber-style/core'
import { createApp, defineComponent, h, nextTick, Teleport, type Component } from 'vue'
import {
  at,
  bindEngine,
  CacheProvider,
  configure,
  createCache,
  createStyle,
  Direction,
  getEngine,
  ThemeScript,
  useCache,
  useSelectTheme,
  useSwitchTheme,
} from './index'

const theme = { palette: { primary: '#1b5fd1' }, space: [0, 4, 8, 16] }
const dark = { palette: { primary: '#8ab4ff' }, space: [0, 4, 8, 16] }
const {
  styled,
  StyleSheet,
  useStyle,
  apply,
  css,
  ThemeProvider,
  ThemeScope,
  useTheme,
  useThemeClass,
  when,
  whenScheme,
  keyframes,
  globalStyles,
  Global,
  useStyleValue,
} = createStyle(theme, { prefix: 'vuedoc' })

const mount = (root: Component) => {
  const element = document.body.appendChild(document.createElement('div'))
  const app = createApp(root)
  app.mount(element)
  return {
    element,
    leave: () => {
      app.unmount()
      element.remove()
    },
  }
}

describe('the examples of the Vue reference pages', () => {
  it('configure', () => {
    // ex configure
    configure({ prefix: 'app', hasLabels: false })

    const { prefix } = getEngine().cache // 'app'
    // end

    expect(prefix).toBe('app')
  })

  it('createStyle', () => {
    // ex createStyle
    const { styled, engine } = createStyle(theme, { prefix: 'doc' })
    const Title = styled.h1(({ theme }) => ({ color: theme.palette.primary }))

    const engineOfMine = createEngine(theme, { prefix: 'mine' })
    const mine = bindEngine(engineOfMine)
    // end

    const view = mount({ render: () => h(Title, null, () => 'Plan') })
    expect(view.element.querySelector('h1')?.className).toContain('doc-')
    expect(engine.cache.prefix).toBe('doc')
    expect(mine.engine).toBe(engineOfMine)
    view.leave()
  })

  it('styled', () => {
    // ex styled
    const Button = styled('button', {
      label: 'button',
      shouldForwardProp: (prop) => prop !== 'isActive',
    })({ padding: 8 }, ({ isActive, theme }) => ({
      color: isActive ? theme.palette.primary : 'inherit',
    }))

    const Link = styled(Button)({ textDecoration: 'underline' })
    const page = () => h(Link, { as: 'a', href: '/plan', isActive: true }, () => 'Plan')
    // end

    const view = mount({ render: page })
    const link = view.element.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/plan')
    expect(link.hasAttribute('isactive')).toBe(false)
    view.leave()
  })

  it('StyleSheet', () => {
    // ex StyleSheet
    const sheet = StyleSheet.create((theme) => ({ card: { padding: theme.space[2] } }))
    const plain = StyleSheet.create({ title: { fontSize: 18 } })
    const Box = styled.div({ borderRadius: 8 })

    const Card = defineComponent({
      setup() {
        const styles = useStyle(sheet)
        return () => h(Box, { style: styles.card }, () => h('h2', apply(plain.title), 'Plan'))
      },
    })
    // end

    const view = mount(Card)
    expect(view.element.querySelector('h2')?.className).not.toBe('')
    view.leave()
  })

  it('css', () => {
    // ex css
    const rounded = css({ borderRadius: 8 }, { padding: 16 })
    const Panel = styled.div({ margin: 0 })

    const page = () => h(Panel, { style: rounded }, () => 'Plan')
    // end

    const view = mount({ render: page })
    expect(view.element.querySelector('div')?.getAttribute('style')).toBe(null)
    view.leave()
  })

  it('ThemeProvider', () => {
    // ex ThemeProvider
    const Primary = defineComponent({
      setup() {
        const current = useTheme()
        return () => h('p', current.value.palette.primary)
      },
    })

    const page = () =>
      h(ThemeProvider, { theme }, () => [
        h(Primary),
        h(ThemeProvider, { theme: { palette: { primary: '#c2410c' } } }, () => h(Primary)),
      ])
    // end

    const view = mount({ render: page })
    expect(view.element.textContent).toBe('#1b5fd1#c2410c')
    view.leave()
  })

  it('useSwitchTheme', async () => {
    // ex useSwitchTheme
    const Picker = defineComponent({
      setup() {
        const [current, setTheme, names] = useSelectTheme()
        return () =>
          h(
            'select',
            {
              value: current.value,
              onChange: (event: Event) => setTheme((event.target as HTMLSelectElement).value),
            },
            names.value.map((name) => h('option', { key: name }, name))
          )
      },
    })

    const Toggle = defineComponent({
      setup() {
        const [name, setTheme] = useSwitchTheme<{ light: unknown; dark: unknown }>()
        return () =>
          h(
            'button',
            { onClick: () => setTheme(name.value === 'dark' ? 'light' : 'dark') },
            name.value
          )
      },
    })

    const page = () =>
      h(ThemeProvider, { themes: { light: theme, dark }, defaultTheme: 'light' }, () => [
        h(Picker),
        h(Toggle),
      ])
    // end

    const view = mount({ render: page })
    await nextTick()
    view.element.querySelector('button')!.click()
    await nextTick()
    expect(view.element.querySelector('button')!.textContent).toBe('dark')
    expect(view.element.querySelectorAll('option')).toHaveLength(2)
    view.leave()
  })

  it('ThemeScope', () => {
    // ex ThemeScope
    const Menu = () => h(Teleport, { to: 'body' }, [h(ThemeScope, null, () => h('menu', 'Save'))])

    const Name = defineComponent({
      setup() {
        const className = useThemeClass()
        return () => h('code', className.value)
      },
    })

    const page = () =>
      h(ThemeProvider, { theme }, () => h(ThemeProvider, { theme: dark }, () => [h(Menu), h(Name)]))
    // end

    const view = mount({ render: page })
    const className = view.element.querySelector('code')!.textContent
    expect(document.body.querySelector('menu')!.parentElement!.className).toBe(className)
    view.leave()
  })

  it('ThemeScript', () => {
    // ex ThemeScript
    const head = () => h(ThemeScript, { names: ['light', 'dark'], system: true, nonce: 'r4nd0m' })
    // end

    const view = mount({ render: head })
    expect(view.element.querySelector('script')!.getAttribute('nonce')).toBe('r4nd0m')
    view.leave()
  })

  it('when', () => {
    // ex when
    const Card = styled.div({
      ...at(when(dark), { borderWidth: 1 }),
      ...at(when('contrast'), { borderWidth: 2 }),
      ...at(whenScheme('dark'), { boxShadow: 'none' }),
    })
    // end

    const view = mount({ render: () => h(Card) })
    expect(view.element.querySelector('div')!.className).not.toBe('')
    view.leave()
  })

  it('Global', () => {
    // ex Global
    const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })
    const base = globalStyles((theme) => ({
      body: { color: theme.palette.primary, animation: `${fade} 1s` },
    }))

    const page = () => h(Global, { styles: base })
    // end

    const view = mount({ render: page })
    expect(view.element.textContent).toBe('')
    view.leave()
  })

  it('Direction', () => {
    // ex Direction
    const page = () => h(Direction, { dir: 'rtl' }, () => h('p', 'Plan'))
    // end

    const view = mount({ render: page })
    expect(view.element.querySelector('[dir="rtl"] p')?.textContent).toBe('Plan')
    view.leave()
  })

  it('useStyleValue', async () => {
    // ex useStyleValue
    const Bar = styled.button(({ width }) => ({ width: `${width}` }))

    const Progress = defineComponent({
      setup() {
        const width = useStyleValue('10%')
        const grow = () => {
          width.value = parseFloat(String(width.value)) + 10
        }
        return () => h(Bar, { width, onClick: grow }, () => 'grow')
      },
    })
    // end

    const view = mount(Progress)
    view.element.querySelector('button')!.click()
    await nextTick()
    expect(view.element.querySelector('button')!.textContent).toBe('grow')
    view.leave()
  })

  it('CacheProvider', () => {
    // ex CacheProvider
    const cache = createCache({ key: 'panel' })
    const Label = styled.span({ fontWeight: 700 })

    const Prefix = defineComponent({
      setup() {
        const current = useCache()
        return () => h('code', current.prefix)
      },
    })

    const page = () =>
      h(CacheProvider, { value: cache }, () => [h(Label, null, () => 'Plan'), h(Prefix)])
    // end

    const view = mount({ render: page })
    expect(view.element.querySelector('span')!.className).toContain('panel-')
    expect(view.element.querySelector('code')!.textContent).toBe('panel')
    view.leave()
  })
})
