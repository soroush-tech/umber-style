import * as motion from '@umber-style/motion'
import { styled, useMediaQuery } from '@umber-style/react'
import { useState } from 'react'
import { Button, Code, Dot, Grid, Label, Row, Section, Stack, Track, travel } from '../ui'

const {
  animation,
  anticipate,
  bounce,
  bounces,
  cubicBezier,
  easeIn,
  easeInOut,
  easeInOutBack,
  easeOut,
  evaluate,
  expoOut,
  fromCss,
  hold,
  interpolate,
  linear,
  mirrorEasing,
  mix,
  overshoot,
  overshoots,
  progressAt,
  quadIn,
  reverseEasing,
  sineInOut,
  spring,
  springs,
  steps,
  toCss,
  wiggle,
  wiggles,
} = motion

const groupNames = [
  'CSS kinds',
  'physics',
  'named presets',
  'physics presets',
  'turned round',
] as const
type GroupName = (typeof groupNames)[number]

const groups: Record<GroupName, Record<string, string>> = {
  'CSS kinds': {
    'cubicBezier(0.2, 0, 0, 1)': cubicBezier(0.2, 0, 0, 1),
    'steps(6)': steps(6),
    hold,
    'linear([0, 0.8, 1])': linear([0, { value: 0.8, at: 0.5 }, 1]),
  },
  physics: {
    spring: spring({ stiffness: 170, damping: 12, mass: 1 }),
    bounce: bounce({ bounces: 3, damping: 35, mass: 1 }),
    wiggle: wiggle({ wiggles: 3, damping: 20, mass: 1 }),
    overshoot: overshoot({ damping: 20, mass: 1 }),
  },
  'named presets': { easeIn, easeOut, easeInOut, easeInOutBack, sineInOut, quadIn, expoOut },
  'physics presets': {
    'springs.gentle': springs.gentle,
    'springs.bouncy': springs.bouncy,
    'springs.elastic': springs.elastic,
    'bounces.firm': bounces.firm,
    'wiggles (first)': Object.values(wiggles)[0],
    'overshoots (first)': Object.values(overshoots)[0],
  },
  'turned round': {
    'reverseEasing(easeIn)': reverseEasing(easeIn),
    'mirrorEasing(quadIn)': mirrorEasing(quadIn),
    anticipate,
  },
}

interface RunnerProps {
  easing: string
  isPaused: boolean
}

const Runner = styled(Dot)<RunnerProps>(({ easing, isPaused }) => ({
  ...animation({
    keyframes: travel,
    duration: 1600,
    easing,
    iterations: 'infinite',
    direction: 'alternate',
  }),
  animationPlayState: isPaused ? 'paused' : 'running',
}))

export function Easings() {
  const [group, setGroup] = useState<GroupName>('physics')
  const [isPaused, setPaused] = useState(false)
  const isReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const maths = [
    ['toCss({ kind: "bezier", ... })', toCss({ kind: 'bezier', x1: 0.2, y1: 0, x2: 0, y2: 1 })],
    ['fromCss("ease-in")', JSON.stringify(fromCss('ease-in'))],
    ['fromCss("wobble")', String(fromCss('wobble'))],
    ['evaluate(easeInOut, 0.5)', evaluate(easeInOut, 0.5).toFixed(2)],
    [
      'progressAt(2 x 1s alternate, 1500)',
      JSON.stringify(
        progressAt(
          { duration: 1000, iterations: 2, direction: 'alternate', fill: 'forwards' },
          1500
        )
      ),
    ],
    ["mix('#000000', '#ffffff', 0.5)", mix('#000000', '#ffffff', 0.5)],
    ['interpolate([0, 100], [0, 1])(50)', interpolate([0, 100], [0, 1])(50)],
  ]
  return (
    <Section
      id="easings"
      title="Easings"
      caption="Easings are CSS strings. Physics curves are sampled into linear() ramps, so no script runs while they play."
    >
      {isReduced && (
        <Code>Your system asks for reduced motion: animations land on their end state.</Code>
      )}
      <Row>
        {groupNames.map((key) => (
          <Button key={key} aria-pressed={group === key} onClick={() => setGroup(key)}>
            {key}
          </Button>
        ))}
        <Button aria-pressed={isPaused} onClick={() => setPaused(!isPaused)}>
          pause
        </Button>
      </Row>
      <Grid min={240}>
        {Object.entries(groups[group]).map(([name, easing]) => (
          <Stack key={name} gap={1}>
            <Code>{name}</Code>
            <Track>
              <Runner easing={easing} isPaused={isPaused} />
            </Track>
          </Stack>
        ))}
      </Grid>
      <Stack gap={1}>
        <Label>the same maths in JavaScript</Label>
        {maths.map(([call, result]) => (
          <Row key={call}>
            <Code>{call}</Code>
            <span>{String(result)}</span>
          </Row>
        ))}
      </Stack>
    </Section>
  )
}
