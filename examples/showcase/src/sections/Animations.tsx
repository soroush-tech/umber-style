import {
  animation,
  animations,
  cubicBezier,
  easeInOut,
  easeOut,
  on,
  springs,
  toggle,
  transition,
  transitions,
} from '@umber-style/motion'
import { useToggle } from '@umber-style/motion/react'
import { keyframes, styled } from '@umber-style/react'
import { useRef, useState } from 'react'
import { Box, Button, fade, Grid, Label, rise, Row, Section, Stack, Tile } from '../ui'

const spin = keyframes({ from: { rotate: '0deg' }, to: { rotate: '360deg' } }, { label: 'spin' })
const nudge = keyframes(
  { from: { translate: '0 0' }, to: { translate: '24px 0' } },
  { label: 'nudge' }
)

const Appear = styled(Tile)(
  animation({ keyframes: rise, duration: 600, easing: easeOut, fill: 'both' })
)
const Loop = styled(Tile)<{ state: 'running' | 'paused' }>(({ state }) => ({
  ...animation({
    keyframes: nudge,
    duration: 800,
    iterations: 'infinite',
    direction: 'alternate',
    easing: easeInOut,
  }),
  animationPlayState: state,
}))
const Both = styled('div')(({ theme }) => ({
  width: 56,
  height: 56,
  borderRadius: theme.radii.md,
  backgroundColor: theme.palette.primary,
  ...animations([
    animation({
      keyframes: spin,
      duration: theme.motion.duration.slow,
      iterations: 3,
      easing: theme.motion.easing.standard,
    }),
    animation({ keyframes: fade, duration: 500, delay: 100, fill: 'both' }),
  ]),
}))
const Added = styled(Tile)(
  animations([
    animation({ keyframes: nudge, duration: 900, iterations: 'infinite', direction: 'alternate' }),
    animation({
      keyframes: keyframes({ to: { translate: '0 12px' } }, { label: 'drop' }),
      duration: 600,
      iterations: 'infinite',
      direction: 'alternate',
      composition: 'add',
    }),
  ])
)

export function AnimationSection() {
  const [run, setRun] = useState(0)
  const [isPaused, setPaused] = useState(false)
  return (
    <Section
      id="animation"
      title="animation() and animations()"
      caption="The animation-* longhands as a style object: fill, iterations, direction, composition, motion tokens, several at once."
    >
      <Row>
        <Button onClick={() => setRun(run + 1)}>replay</Button>
        <Button aria-pressed={isPaused} onClick={() => setPaused(!isPaused)}>
          pause loop
        </Button>
      </Row>
      <Grid min={160}>
        <Appear key={`a${run}`}>fill: both</Appear>
        <Loop state={isPaused ? 'paused' : 'running'}>infinite alternate</Loop>
        <Both key={`b${run}`} aria-label="two animations with theme tokens" />
        <Added>composition: add</Added>
      </Grid>
    </Section>
  )
}

const Fader = styled(Tile)(({ theme }) => ({
  ...transitions([
    transition({ property: 'border-radius', duration: theme.motion.duration.base }),
    transition({ property: 'transform', duration: 500, easing: springs.bouncy }),
    transition({ property: 'opacity', duration: 300, easing: easeOut, delay: 50 }),
  ]),
  '&[data-big]': { transform: 'scale(1.12)', borderRadius: 32, opacity: 0.75 },
}))
const Single = styled(Tile)({
  ...transition({ property: 'letter-spacing', duration: 400 }),
  '&:hover': { letterSpacing: 3 },
})

const Hover = styled('button')(({ theme }) => ({
  font: 'inherit',
  border: 0,
  padding: theme.space[4],
  borderRadius: theme.radii.md,
  backgroundColor: theme.palette.sunken,
  color: theme.palette.text,
  opacity: 0.85,
  ...on('hover', { opacity: 1, transform: 'translateY(-4px)' }, { duration: 200, easing: easeOut }),
}))
const Focus = styled(Hover)(({ theme }) =>
  on(
    'focus',
    { backgroundColor: theme.palette.primary, color: theme.palette.onPrimary },
    { duration: 250 }
  )
)
const Active = styled(Hover)(on('active', { transform: 'scale(0.92)' }, { duration: 100 }))
const Panel = styled(Box)(({ theme }) => ({
  opacity: 0.35,
  transform: 'translateX(0)',
  ...on(
    'toggle',
    { opacity: 1, transform: 'translateX(16px)' },
    { duration: 300, easing: cubicBezier(0.2, 0, 0, 1) }
  ),
  border: `1px solid ${theme.palette.border}`,
}))

export function Transitions() {
  const [isBig, setBig] = useState(false)
  const [isOn, flip, props] = useToggle()
  const panel = useRef<HTMLDivElement>(null)
  return (
    <Section
      id="transitions"
      title="transition() and on()"
      caption="Transitions from a builder, and triggers: hover, focus, active and toggle (the data-on attribute)."
    >
      <Row>
        <Button aria-pressed={isBig} onClick={() => setBig(!isBig)}>
          change state
        </Button>
      </Row>
      <Grid>
        <Fader data-big={isBig || undefined}>transitions()</Fader>
        <Single>transition() on hover</Single>
      </Grid>
      <Grid>
        <Hover>on('hover')</Hover>
        <Focus>on('focus'): Tab here</Focus>
        <Active>on('active'): press</Active>
      </Grid>
      <Grid min={240}>
        <Stack gap={2}>
          <Label>useToggle()</Label>
          <Row>
            <Button aria-pressed={isOn} data-testid="use-toggle" onClick={flip}>
              toggle
            </Button>
          </Row>
          <Panel {...props}>on('toggle') through props</Panel>
        </Stack>
        <Stack gap={2}>
          <Label>toggle(element)</Label>
          <Row>
            <Button onClick={() => panel.current && toggle(panel.current)}>toggle</Button>
          </Row>
          <Panel ref={panel}>no React state at all</Panel>
        </Stack>
      </Grid>
    </Section>
  )
}
