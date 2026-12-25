import { inView } from '@umber-style/motion'
import { Global, globalStyles, styled, ThemeProvider } from '@umber-style/react'
import { useEffect, useState } from 'react'
import manifest from '../package.json'
import { AnimationSection, Transitions } from './sections/Animations'
import { Basics, Extending, Selectors, Variants } from './sections/Basics'
import { Easings } from './sections/Easings'
import { Enter } from './sections/Enter'
import { Globals } from './sections/Globals'
import { Layers } from './sections/Layers'
import { Layout } from './sections/Layout'
import { Listeners } from './sections/Listeners'
import { Live } from './sections/Live'
import { NotShown } from './sections/NotShown'
import { Reduced } from './sections/Reduced'
import { Rtl } from './sections/Rtl'
import { ProgressBar, Scroll } from './sections/Scroll'
import { Sequence } from './sections/Sequence'
import { CssSection, Sheets } from './sections/Sheets'
import { ThemePicker, Themes } from './sections/Themes'
import { LiveValues, Tokens } from './sections/Tokens'
import { colorSchemes, themes } from './theme'

// Read from the manifest, so the page states the version it was installed with.
const version = manifest.dependencies['@umber-style/react']

const base = globalStyles((theme) => ({
  '*, *::before, *::after': { boxSizing: 'border-box' },
  body: {
    margin: 0,
    backgroundColor: theme.palette.bg,
    color: theme.palette.text,
    fontFamily: theme.fonts.body,
    lineHeight: 1.55,
  },
}))

const nav = {
  styled: [
    ['basics', 'Basics'],
    ['variants', 'Variants'],
    ['extending', 'Extending, as'],
    ['selectors', 'Selectors, queries'],
    ['sheets', 'StyleSheet, style'],
    ['css', 'css, cx'],
    ['globals', 'Global, keyframes'],
    ['themes', 'Themes'],
    ['tokens', 'Tokens, units'],
    ['live-values', 'Live values'],
    ['rtl', 'Right to left'],
    ['layers', 'Cascade layers'],
  ],
  motion: [
    ['easings', 'Easings'],
    ['animation', 'animation()'],
    ['transitions', 'transition(), on()'],
    ['enter', 'enter, stagger'],
    ['scroll', 'Scroll-driven'],
    ['reduced', 'Reduced motion'],
    ['live-motion', 'Live motion'],
    ['listeners', 'Listeners'],
    ['layout', 'Push and collapse'],
    ['sequence', 'Sequences'],
    ['not-shown', 'Not shown'],
  ],
}

const Shell = styled('div', { name: 'Shell' })(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  [`@media (min-width: ${theme.breakpoints.lg})`]: { gridTemplateColumns: '240px minmax(0, 1fr)' },
}))

const Side = styled('nav', { name: 'Nav' })(({ theme }) => ({
  position: 'sticky',
  top: 0,
  zIndex: 10,
  display: 'flex',
  gap: theme.space[2],
  alignItems: 'center',
  overflowX: 'auto',
  padding: theme.space[3],
  backgroundColor: theme.palette.bg,
  borderBottom: `1px solid ${theme.palette.border}`,
  [`@media (min-width: ${theme.breakpoints.lg})`]: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 2,
    height: '100vh',
    overflowY: 'auto',
    padding: theme.space[4],
    borderBottom: 0,
    borderRight: `1px solid ${theme.palette.border}`,
  },
}))

const Group = styled('strong')(({ theme }) => ({
  fontSize: theme.fontSizes.xs,
  textTransform: 'uppercase',
  letterSpacing: theme.letterSpacings.wide,
  color: theme.palette.muted,
  paddingBlock: theme.space[2],
}))

const Link = styled('a')(({ theme }) => ({
  color: theme.palette.text,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  fontSize: theme.fontSizes.sm,
  padding: '3px 10px',
  borderRadius: theme.radii.sm,
  '&:hover': { backgroundColor: theme.palette.sunken },
  '&[aria-current="true"]': {
    backgroundColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  },
}))

const Main = styled('main')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: theme.space[5],
  padding: theme.space[4],
  maxWidth: 1000,
  width: '100%',
  marginInline: 'auto',
  [`@media (min-width: ${theme.breakpoints.md})`]: { padding: theme.space[6] },
}))

const Heading = styled('h1')(({ theme }) => ({
  margin: 0,
  fontSize: theme.fontSizes.xl,
  letterSpacing: theme.letterSpacings.tight,
  lineHeight: 1.15,
}))

const Footer = styled('footer')(({ theme }) => ({
  color: theme.palette.muted,
  fontSize: theme.fontSizes.xs,
  paddingBlock: theme.space[5],
}))

function Nav() {
  const [current, setCurrent] = useState('basics')
  useEffect(() => {
    const stops = Array.from(document.querySelectorAll('main section[id]'), (section) =>
      inView(section, () => setCurrent(section.id), { margin: '-30% 0px -65% 0px' })
    )
    return () => stops.forEach((stop) => stop())
  }, [])
  return (
    <Side aria-label="sections">
      {Object.entries(nav).map(([group, links]) => [
        <Group key={group}>{group}</Group>,
        ...links.map(([id, label]) => (
          <Link key={id} href={`#${id}`} aria-current={current === id}>
            {label}
          </Link>
        )),
      ])}
    </Side>
  )
}

export function App() {
  return (
    <ThemeProvider themes={themes} colorSchemes={colorSchemes} defaultTheme="system">
      <Global styles={base} />
      <ProgressBar aria-hidden />
      <Shell>
        <Nav />
        <Main>
          <header>
            <Heading>UmberStyle: styled and motion</Heading>
            <p>
              One page, every web scenario of the docs. No CSS files and no hand-written style
              attribute.
            </p>
            <ThemePicker />
          </header>
          <Basics />
          <Variants />
          <Extending />
          <Selectors />
          <Sheets />
          <CssSection />
          <Globals />
          <Themes />
          <Tokens />
          <LiveValues />
          <Rtl />
          <Layers />
          <Easings />
          <AnimationSection />
          <Transitions />
          <Enter />
          <Scroll />
          <Reduced />
          <Live />
          <Listeners />
          <Layout />
          <Sequence />
          <NotShown />
          <Footer>@umber-style/react, motion, rtl, css {version} - React 19.3 - Vite 8</Footer>
        </Main>
      </Shell>
    </ThemeProvider>
  )
}
