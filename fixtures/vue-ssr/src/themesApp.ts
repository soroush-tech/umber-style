import { PAGE_DEFAULT, pageColorSchemes, pageThemes } from '@umber-fixtures/shared/pageThemes'
import { useSwitchTheme, type ThemeChoices } from '@umber-style/vue'
import { defineComponent, h, onMounted, ref } from 'vue'
import { styled, ThemeProvider } from './style'

// The page of /themes-cookie: a switch for the page, and a panel with a switch of its own, rendered with the
// theme choices of the request. The test ids are those of the React page, so the two share their tests.

const PANEL = 'panel'
const panelThemes = {
  light: { palette: { surface: '#eef6ee', text: '#16301b' } },
  dark: { palette: { surface: '#132216', text: '#d8f0dc' } },
}

const Body = styled('main', { name: 'ThemesBody' })(({ theme }) => ({
  backgroundColor: theme.palette.background,
  color: theme.palette.text,
  minHeight: '100vh',
}))

const Box = styled('section', { name: 'ThemesBox' })(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  padding: theme.space[3],
}))

const Choices = defineComponent({
  props: {
    label: { type: String, required: true },
    names: { type: Array as () => readonly string[], required: true },
    switchKey: { type: String, default: undefined },
  },
  setup(props) {
    const [current, setTheme] = useSwitchTheme(props.switchKey)
    return () =>
      h(
        'p',
        props.names.map((name) =>
          h(
            'button',
            {
              type: 'button',
              'aria-pressed': current.value === name,
              'data-testid': `${props.label}-${name}`,
              onClick: () => setTheme(name),
            },
            name
          )
        )
      )
  },
})

/** The app of the page for the theme choices of one request. */
export const createThemesApp = (choices: ThemeChoices) =>
  defineComponent({
    setup() {
      // Empty on the server: the tests read it to know that the page has hydrated.
      const state = ref('')
      onMounted(() => (state.value = 'mounted'))
      return () =>
        h(
          ThemeProvider,
          {
            themes: pageThemes,
            defaultTheme: PAGE_DEFAULT,
            colorSchemes: pageColorSchemes,
            choices,
          },
          () =>
            h(Body, { 'data-testid': 'body' }, () => [
              h(Choices, { label: 'page', names: ['system', 'light', 'dark', 'contrast'] }),
              h(Box, { 'data-testid': 'case-1' }, () => 'The page'),
              h(
                ThemeProvider,
                { themes: panelThemes, defaultTheme: 'dark', switchKey: PANEL },
                () =>
                  h(Box, { 'data-testid': 'case-4' }, () => [
                    h(Choices, {
                      label: 'panel (from inside)',
                      names: ['light', 'dark'],
                      switchKey: PANEL,
                    }),
                  ])
              ),
              h('code', { 'data-testid': 'computed-1' }, state.value),
            ])
        )
    },
  })
