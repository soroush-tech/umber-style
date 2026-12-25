import {
  at,
  type ColorScheme,
  getEngine,
  styled,
  ThemeProvider,
  ThemeScope,
  useSelectTheme,
  useSwitchTheme,
  useTheme,
  useThemeClass,
  when,
  whenScheme,
} from '@umber-style/react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { colorSchemes, dark, light, themes } from '../theme'
import { Button, Code, Grid, Label, Row, Section, Stack, Tile } from '../ui'

interface SwitchProps {
  /** The switch of a nested provider; with none it is the switch of the page. */
  switchKey?: string
}

export function ThemePicker({ switchKey }: SwitchProps) {
  const [current, setTheme, names] = useSelectTheme<typeof themes>(switchKey)
  return (
    <PickerRow role="group" aria-label={switchKey ? `${switchKey} theme` : 'page theme'}>
      {names.map((name) => (
        <Button
          key={name}
          aria-pressed={current === name}
          data-theme-choice={name}
          onClick={() => setTheme(name)}
        >
          {name}
        </Button>
      ))}
    </PickerRow>
  )
}
const PickerRow = styled(Row)({ gap: 6, minHeight: 36 })

const Sample = styled('div', { name: 'Sample' })(({ theme }) => ({
  backgroundColor: theme.palette.bg,
  color: theme.palette.text,
  border: `1px solid ${theme.palette.border}`,
  borderRadius: theme.radii.md,
  padding: theme.space[4],
  display: 'flex',
  flexDirection: 'column',
  gap: theme.space[3],
  alignItems: 'flex-start',
}))

const Conditions = styled('div', { name: 'Conditions' })(({ theme }) => ({
  padding: theme.space[3],
  borderRadius: theme.radii.md,
  border: `2px solid ${theme.palette.border}`,
  ...at(when('ocean'), { borderStyle: 'dashed', borderColor: theme.palette.primary }),
  ...at(when('berry'), { borderRadius: theme.radii.full, borderColor: theme.palette.primary }),
  ...at(whenScheme('dark'), { boxShadow: `0 0 18px ${theme.palette.primary}` }),
}))

const Sun = styled('span')({ display: 'inline', ...at(whenScheme('dark'), { display: 'none' }) })
const Moon = styled('span')({ display: 'none', ...at(whenScheme('dark'), { display: 'inline' }) })

function Name({ switchKey }: SwitchProps) {
  const [name] = useSwitchTheme<typeof themes>(switchKey)
  const theme = useTheme()
  return (
    <span>
      name <Code>{name ?? '-'}</Code> useTheme().palette.primary{' '}
      <Code>{theme.palette.primary}</Code>
    </span>
  )
}

// A token registered with a type can be transitioned itself. The class of the theme is put on this element.
const Registered = styled('div')(({ theme }) => ({
  transition: '--show-palette-primary 900ms linear',
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  borderRadius: theme.radii.md,
  padding: theme.space[4],
}))

const Toast = styled('div')(({ theme }) => ({
  position: 'fixed',
  insetInlineEnd: theme.space[4],
  insetBlockEnd: theme.space[4],
  zIndex: 20,
  padding: theme.space[4],
  borderRadius: theme.radii.md,
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  border: `2px solid ${theme.palette.primary}`,
  maxWidth: 260,
}))

function PortalDemo() {
  const [isOpen, setOpen] = useState(false)
  const themeClass = useThemeClass()
  return (
    <Stack gap={2}>
      <Row>
        <Button onClick={() => setOpen(!isOpen)}>{isOpen ? 'close' : 'open'} portal</Button>
      </Row>
      <span>
        useThemeClass(): <Code>{themeClass}</Code>
      </span>
      {isOpen &&
        createPortal(
          <ThemeScope>
            <Toast>A portal in document.body; ThemeScope keeps the nested theme.</Toast>
          </ThemeScope>,
          document.body
        )}
    </Stack>
  )
}

const opposite = { light: dark, dark: light, ocean: themes.berry, berry: themes.ocean }
const oppositeSchemes = {
  light: 'dark',
  dark: 'light',
  ocean: 'light',
  berry: 'dark',
} satisfies Record<keyof typeof themes, ColorScheme>

export function Themes() {
  const [isAlt, setAlt] = useState(false)
  // A theme added at run time: its rule is made on the first call.
  const extra = getEngine().themeClass({
    palette: { primary: isAlt ? '#0b7a4b' : '#5b3fc4', onPrimary: '#ffffff' },
  })
  return (
    <Section
      id="themes"
      title="Themes"
      caption="Named themes on an attribute of <html>: switching renders no styled component. Nested followers, a panel with its own switch, when() conditions, portals."
    >
      <Stack gap={2}>
        <Label>page theme: system follows the device</Label>
        <ThemePicker />
        <Name />
        <span>
          whenScheme icon: <Sun>sun</Sun>
          <Moon>moon</Moon>
        </span>
      </Stack>
      <Conditions>
        when('ocean') dashes the border, when('berry') rounds it, whenScheme('dark') adds a glow.
      </Conditions>
      <Grid min={240}>
        <ThemeProvider themes={opposite} colorSchemes={oppositeSchemes}>
          <Sample>
            <Label>follower that swaps the names</Label>
            <Tile>always the opposite</Tile>
          </Sample>
        </ThemeProvider>
        <ThemeProvider theme={{ palette: { primary: '#d1495b', onPrimary: '#ffffff' } }}>
          <Sample>
            <Label>nested partial theme</Label>
            <Tile>only primary changes</Tile>
            <PortalDemo />
          </Sample>
        </ThemeProvider>
        <ThemeProvider
          themes={themes}
          colorSchemes={colorSchemes}
          defaultTheme="dark"
          switchKey="panel"
        >
          <Sample>
            <Label>panel with switchKey</Label>
            <ThemePicker switchKey="panel" />
            <Name switchKey="panel" />
            <Tile>the page does not move me</Tile>
          </Sample>
        </ThemeProvider>
      </Grid>
      <Stack gap={2}>
        <Label>registered token and a theme class added at run time</Label>
        <Row>
          <Button onClick={() => setAlt(!isAlt)}>swap the class (the variable transitions)</Button>
        </Row>
        <Registered className={extra}>--show-palette-primary is registered as a color</Registered>
      </Stack>
    </Section>
  )
}
