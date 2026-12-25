import {
  animate,
  type AnimateControls,
  followValue,
  mapValue,
  pointerValue,
  scrollVelocityValue,
  scrub,
  spring,
  styleValue,
  type StyleValue,
} from '@umber-style/motion'
import {
  useAnimate,
  useMotionValue,
  useSpringValue,
  useTransformValue,
} from '@umber-style/motion/react'
import { styled, type StyleProp, useCache } from '@umber-style/react'
import { type PointerEvent, useEffect, useRef, useState } from 'react'
import {
  Box,
  Button,
  Code,
  Grid,
  Label,
  rise,
  Row,
  Section,
  Slider,
  Stack,
  Tile,
  travel,
  Track,
  Dot,
} from '../ui'

const Bar = styled('div')(({ theme }) => ({
  height: 14,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.primary,
  transformOrigin: '0 50%',
}))
const Well = styled(Box)({ padding: 6, borderRadius: 999 })
const Ball = styled('div')(({ theme }) => ({
  position: 'absolute',
  left: 0,
  top: 0,
  width: 36,
  height: 36,
  margin: -18,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.primary,
  pointerEvents: 'none',
}))
const Ghost = styled(Ball)(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `2px solid ${theme.palette.accent}`,
}))
const Pad = styled(Box)({
  position: 'relative',
  height: 200,
  overflow: 'hidden',
  touchAction: 'none',
})

function Springs() {
  const target = useMotionValue(0.2)
  const eased = useSpringValue(target, { stiffness: 220, damping: 14, mass: 1 })
  const percent = useTransformValue(() => `${Math.round(eased.get() * 100)}%`)
  return (
    <Stack gap={2}>
      <Label>useMotionValue, useSpringValue, useTransformValue</Label>
      <Slider
        label="target"
        max={1}
        step={0.01}
        initial={0.2}
        onValue={(value) => target.set(value)}
      />
      <Well>
        <Bar style={{ transform: `scaleX(${eased})` }} />
      </Well>
      <Well>
        <Bar style={{ width: percent }} />
      </Well>
    </Stack>
  )
}

function Follow() {
  const x = useMotionValue(20, { unit: 'px' })
  const y = useMotionValue(20, { unit: 'px' })
  const springX = useSpringValue(x, { stiffness: 180, damping: 18, mass: 1, unit: 'px' })
  const springY = useSpringValue(y, { stiffness: 180, damping: 18, mass: 1, unit: 'px' })
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    x.set(event.clientX - box.left)
    y.set(event.clientY - box.top)
  }
  return (
    <Stack gap={2}>
      <Label>pointer following: move over the box</Label>
      <Pad onPointerMove={move} onPointerDown={move} data-testid="pointer-pad">
        <Ghost style={{ transform: `translate(${x}, ${y})` }} />
        <Ball style={{ transform: `translate(${springX}, ${springY})` }} />
      </Pad>
    </Stack>
  )
}

function Animated() {
  const run = useAnimate()
  const box = useRef<HTMLDivElement>(null)
  const width = useMotionValue(0.1)
  const controls = useRef<AnimateControls>(null)
  return (
    <Stack gap={2}>
      <Label>useAnimate: values and elements, with controls</Label>
      <Row>
        <Button
          data-testid="use-animate"
          onClick={() => {
            controls.current = run(width, [0.1, 1, 0.5], {
              duration: 2000,
              offsets: [0, 0.6, 1],
              easing: 'ease-in-out',
            })
            if (!box.current) return
            run(box.current, [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], {
              duration: 800,
              easing: spring({ stiffness: 170, damping: 14, mass: 1 }),
            })
          }}
        >
          animate
        </Button>
        <Button onClick={() => controls.current?.pause()}>pause</Button>
        <Button onClick={() => controls.current?.play()}>play</Button>
        <Button onClick={() => controls.current?.complete()}>complete</Button>
        <Button onClick={() => controls.current?.stop()}>stop</Button>
      </Row>
      <Well>
        <Bar style={{ transform: `scaleX(${width})` }} />
      </Well>
      <Tile ref={box}>animate(element)</Tile>
    </Stack>
  )
}

const Scrubbed = styled(Tile)({})

function Scrub() {
  const progress = useMotionValue(0)
  return (
    <Stack gap={2}>
      <Label>scrub(): an animation put where a value says</Label>
      <Slider label="scrub" max={1} step={0.01} onValue={(value) => progress.set(value)} />
      <Scrubbed style={scrub(progress, { keyframes: rise, duration: 1000, easing: 'ease-in-out' })}>
        scrubbed
      </Scrubbed>
    </Stack>
  )
}

interface DriverStyles {
  scrubbed: StyleProp
  tint: StyleProp
  skew: StyleProp
  eased: StyleProp
  hue: StyleProp
}

// The plain JavaScript values: made in an effect, destroyed with it.
function Drivers() {
  const cache = useCache()
  const pad = useRef<HTMLDivElement>(null)
  const [styles, setStyles] = useState<DriverStyles | null>(null)
  const target = useRef<{ follow: StyleValue; hue: StyleValue<string> }>(null)
  useEffect(() => {
    const element = pad.current
    if (!element) return undefined
    const pointer = pointerValue({ element, cache })
    const velocity = scrollVelocityValue({ cache })
    const skew = mapValue(velocity, [-3000, 3000], [-12, 12], { unit: 'deg', cache })
    const tint = mapValue(pointer, [0, 1], ['#e4572e', '#17bebb'], { cache })
    const follow = styleValue(0, { cache })
    const eased = followValue(follow, { duration: 600, easing: 'ease-out', cache })
    const hue = styleValue('#7a4a2b', { cache })
    target.current = { follow, hue }
    setStyles({
      scrubbed: scrub(pointer, { keyframes: travel, duration: 1000 }),
      tint: { backgroundColor: tint },
      skew: { transform: `skewY(${skew})` },
      eased: { transform: `scaleX(${eased})` },
      hue: { backgroundColor: hue },
    })
    return () =>
      [skew, tint, eased, follow, hue, velocity, pointer].forEach((value) => value.destroy())
  }, [cache])
  return (
    <Stack gap={2}>
      <Label>pointerValue, mapValue: move left and right</Label>
      <Box ref={pad}>
        <Stack gap={2}>
          <Track>
            <Dot style={styles?.scrubbed} />
          </Track>
          <Tile style={styles?.tint}>mapValue mixes colours in Oklab</Tile>
        </Stack>
      </Box>
      <Label>scrollVelocityValue: scroll the page fast</Label>
      <Tile style={styles?.skew}>skewed by speed</Tile>
      <Label>followValue, and animate() of a colour</Label>
      <Row>
        <Button onClick={() => target.current?.follow.set(target.current.follow.get() ? 0 : 1)}>
          follow
        </Button>
        <Button
          onClick={() =>
            target.current &&
            animate(target.current.hue, ['#7a4a2b', '#2f6f8f', '#a8245f'], { duration: 1500 })
          }
        >
          animate colour
        </Button>
      </Row>
      <Well>
        <Bar style={styles?.eased} />
      </Well>
      <Tile style={styles?.hue}>a text value</Tile>
    </Stack>
  )
}

export function Live() {
  return (
    <Section
      id="live-motion"
      title="Live motion"
      caption="Values that JavaScript steers: springs, derived values, pointer following, scrubbing and animate(). None of them re-renders."
    >
      <Grid min={300}>
        <Springs />
        <Follow />
        <Animated />
        <Scrub />
        <Drivers />
        <Box>
          <Code>smoothScroll, scrollTo and animate([...]) are in the sequence section below.</Code>
        </Box>
      </Grid>
    </Section>
  )
}
