'use client'

import { brandTheme, darkTheme, lightTheme } from './themes'
import { PAGE_DEFAULT, pageColorSchemes, pageThemes } from './pageThemes'
import { style } from './style'
import { useSwitchTheme, type ThemeChoices } from '@umber-style/react'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

// The four cases of theme switching (#175), on one prerendered page:
// 1. one switch for the page, with three themes;
// 2. a modal in the opposite colours: a nested provider that swaps the names, and follows the page;
// 3. a section with its own colours for each theme: a nested provider that follows the page;
// 4. a panel with its own switch: a nested provider with a switchKey, switched from inside and from outside.
// Every value is a CSS variable, and no element is given a `style` attribute.

const { styled, ThemeProvider, when, whenScheme } = style

// Case 2: the opposite colours. Each name of the page shows the other look.
const oppositeThemes = { light: darkTheme, dark: lightTheme, contrast: lightTheme }
// Its colour schemes follow what it shows, not the names, so form controls and scrollbars match.
const oppositeSchemes = { light: 'dark', dark: 'light', contrast: 'light' } as const

// Case 3: a section with its own colours for each theme of the page.
const sectionThemes = {
  light: brandTheme,
  dark: { palette: { surface: '#10303a', primary: '#7ad0f0' } },
  contrast: { palette: { surface: '#002b36', primary: '#ffffff' } },
}

// Case 4: a panel with its own switch.
const PANEL = 'panel'
const panelThemes = {
  light: { palette: { surface: '#eef6ee', text: '#16301b', primary: '#2f7d3a' } },
  dark: { palette: { surface: '#132216', text: '#d8f0dc', primary: '#7fd08a' } },
}

const Body = styled('main', { name: 'ThemesBody' })(({ theme }) => ({
  backgroundColor: theme.palette.background,
  color: theme.palette.text,
  padding: theme.space[4],
  minHeight: '100vh',
  boxSizing: 'border-box',
}))

const Box = styled('section', { name: 'ThemesBox' })(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  border: `1px solid ${theme.palette.border}`,
  borderRadius: theme.radii[2],
  padding: theme.space[3],
  marginBlock: theme.space[3],
}))

const Accent = styled('strong', { name: 'ThemesAccent' })(({ theme }) => ({
  color: theme.palette.primary,
}))

const Button = styled('button', { name: 'ThemesButton' })(({ theme }) => ({
  marginInlineEnd: theme.space[2],
  padding: `${theme.space[1]}px ${theme.space[3]}px`,
  border: `1px solid ${theme.palette.border}`,
  borderRadius: theme.radii[1],
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  cursor: 'pointer',
  '&[aria-pressed="true"]': {
    backgroundColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  },
}))

// The sun and the moon, chosen by CSS (#182): right at the first paint, with no JavaScript.
const Sun = styled('span', { name: 'ThemesSun' })({
  display: 'inline',
  [when('dark')]: { display: 'none' },
  [when('contrast')]: { display: 'none' },
})
const Moon = styled('span', { name: 'ThemesMoon' })({
  display: 'none',
  [when('dark')]: { display: 'inline' },
})
const DarkSchemeNote = styled('em', { name: 'ThemesDarkSchemeNote' })({
  display: 'none',
  [whenScheme('dark')]: { display: 'inline' },
})

// It is read in the browser after mount, so its line is kept from the first paint: an empty readout
// on the server would grow every box by a line at hydration and move the page.
const Readout = styled('code', { name: 'ThemesReadout' })({
  display: 'block',
  fontSize: 12,
  lineHeight: '18px',
  minHeight: 18,
})

/** What a box shows, read from the browser after mount: its surface, its text and its color-scheme. */
function Computed({ id, target }: { id: string; target: RefObject<HTMLElement | null> }) {
  const [text, setText] = useState('')
  useEffect(() => {
    const read = () => {
      const element = target.current
      if (!element) return
      const computed = getComputedStyle(element)
      setText(
        `surface ${computed.backgroundColor} | text ${computed.color} | color-scheme ${computed.colorScheme}`
      )
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, {
      attributes: true,
      subtree: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [target])
  return <Readout data-testid={`computed-${id}`}>{text}</Readout>
}

function Choices<Name extends string>({
  names,
  current,
  onChoose,
  label,
}: {
  names: readonly Name[]
  current: Name | undefined
  onChoose: (name: Name) => void
  label: string
}) {
  return (
    <p>
      {label}{' '}
      {names.map((name) => (
        <Button
          key={name}
          type="button"
          aria-pressed={current === name}
          data-testid={`${label}-${name}`}
          onClick={() => onChoose(name)}
        >
          {name}
        </Button>
      ))}
      <span>current: {current ?? '(default)'}</span>
    </p>
  )
}

function Case({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  return (
    <Box ref={ref} data-testid={`case-${id}`}>
      <h2>{title}</h2>
      {children}
      <Computed id={id} target={ref} />
    </Box>
  )
}

/** Case 4 switched from outside the panel: the hook finds it by its key, not by where it is called. */
function PanelFromOutside() {
  const [name, setTheme] = useSwitchTheme<typeof panelThemes>(PANEL)
  return (
    <Choices
      label="panel (from outside)"
      names={['light', 'dark']}
      current={name}
      onChoose={setTheme}
    />
  )
}

function PanelFromInside() {
  const [name, setTheme] = useSwitchTheme<typeof panelThemes>(PANEL)
  return (
    <Choices
      label="panel (from inside)"
      names={['light', 'dark']}
      current={name}
      onChoose={setTheme}
    />
  )
}

function PageSwitch() {
  const [name, setTheme] = useSwitchTheme<typeof pageThemes>()
  return (
    <Choices
      label="page"
      names={['system', 'light', 'dark', 'contrast']}
      current={name}
      onChoose={setTheme}
    />
  )
}

/** `choices`: the theme choices of the request, where a server renders the page for each one. */
export function ThemesPage({ choices }: { choices?: ThemeChoices }) {
  return (
    <ThemeProvider
      themes={pageThemes}
      defaultTheme={PAGE_DEFAULT}
      colorSchemes={pageColorSchemes}
      choices={choices}
    >
      <Body data-testid="body">
        <h1>
          Theme switching <Sun>(sun)</Sun>
          <Moon>(moon)</Moon> <DarkSchemeNote>dark scheme</DarkSchemeNote>
        </h1>
        <p>
          Reload with a choice stored: the first paint already shows it. The page has no `style`
          attribute anywhere.
        </p>
        <PageSwitch />
        <PanelFromOutside />

        <Case id="1" title="1. The page: one switch, three themes">
          <p>
            This box and the page follow the page switch. <Accent>Accent</Accent>
          </p>
        </Case>

        <ThemeProvider themes={oppositeThemes} colorSchemes={oppositeSchemes}>
          <Case id="2" title="2. A modal in the opposite colours (follows the page, names swapped)">
            <p>
              Dark on a light page, light on a dark page. <Accent>Accent</Accent>
            </p>
          </Case>
        </ThemeProvider>

        <ThemeProvider themes={sectionThemes}>
          <Case id="3" title="3. A section with its own colours for each theme (follows the page)">
            <p>
              Its surface and accent are its own, its text is the page's. <Accent>Accent</Accent>
            </p>
          </Case>
        </ThemeProvider>

        <ThemeProvider themes={panelThemes} defaultTheme="dark" switchKey={PANEL}>
          <Case id="4" title="4. A panel with its own switch (switchKey)">
            <PanelFromInside />
            <p>
              Independent of the page switch. <Accent>Accent</Accent> <Sun>(sun)</Sun>
              <Moon>(moon)</Moon>
            </p>
            <ThemeProvider themes={sectionThemes}>
              <Case
                id="4b"
                title="4b. A section inside the panel (follows the panel, not the page)"
              >
                <p>
                  <Accent>Accent</Accent>
                </p>
              </Case>
            </ThemeProvider>
          </Case>
        </ThemeProvider>
      </Body>
    </ThemeProvider>
  )
}
