import {
  attrEffect,
  createEffect,
  delay,
  frame,
  cancelFrame,
  hover,
  inView,
  pipe,
  press,
  propEffect,
  resize,
  scope,
  scrollInfo,
  snap,
  styleValue,
  type StyleValue,
} from '@umber-style/motion'
import { useInView } from '@umber-style/motion/react'
import { styled, useCache } from '@umber-style/react'
import { useEffect, useRef, useState } from 'react'
import { Box, Button, Code, Grid, Label, Row, Section, Slider, Stack, Tile } from '../ui'

const Watched = styled(Tile)({
  transition: 'opacity 400ms, scale 400ms',
  opacity: 0.3,
  scale: 0.9,
  '&[data-seen]': { opacity: 1, scale: 1 },
})
const Pressable = styled(Button)(({ theme }) => ({
  '&[data-state="hover"]': { backgroundColor: theme.palette.sunken },
  '&[data-state="press"]': {
    backgroundColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  },
}))
const Meter = styled('meter')({ width: '100%', height: 24 })
const Sizer = styled(Box)({
  resize: 'both',
  overflow: 'auto',
  width: 220,
  height: 80,
  maxWidth: '100%',
})

function Listening() {
  const cache = useCache()
  const hoverRef = useRef<HTMLButtonElement>(null)
  const pressRef = useRef<HTMLButtonElement>(null)
  const holdRef = useRef<HTMLButtonElement>(null)
  const sizeRef = useRef<HTMLDivElement>(null)
  const watched = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLMeterElement>(null)
  const text = useRef<HTMLElement>(null)
  const custom = useRef<HTMLDivElement>(null)
  const percent = useRef<StyleValue>(null)
  const [log, setLog] = useState(['nothing yet'])
  const [size, setSize] = useState('')
  const [scrolled, setScrolled] = useState('0%')
  const [isTicking, setTicking] = useState(false)
  const ticks = useRef<HTMLElement>(null)

  useEffect(() => {
    const say = (line: string) => setLog((lines) => [line, ...lines].slice(0, 4))
    const state = (element: HTMLElement, name?: string) =>
      name ? (element.dataset.state = name) : delete element.dataset.state
    const hovered = hoverRef.current
    const pressed = pressRef.current
    const held = holdRef.current
    const seen = watched.current
    const sized = sizeRef.current
    const gauge = meter.current
    const output = text.current
    const marked = custom.current
    if (!hovered || !pressed || !held || !seen || !sized || !gauge || !output || !marked) {
      return undefined
    }
    // One stop for everything made in here. The callbacks of hover(), press() and inView() give an
    // `Element`, which has no `dataset`, so they use the elements read above.
    return scope(() => {
      hover(hovered, () => {
        state(hovered, 'hover')
        say('hover')
        return () => {
          state(hovered)
          say('hover end')
        }
      })
      press(pressed, () => {
        state(pressed, 'press')
        say('press')
        return (_element, _event, { isCancelled }) => {
          state(pressed)
          say(isCancelled ? 'press cancelled' : 'release')
        }
      })
      press(held, () => say('held 500 ms, twice'), { hold: 500, count: 2 })
      inView(
        seen,
        () => {
          seen.dataset.seen = ''
          return () => delete seen.dataset.seen
        },
        { amount: 0.6, margin: '-10% 0px' }
      )
      scrollInfo(({ y }) => setScrolled(`${Math.round(y.progress * 100)}%`))
      resize(sized, ({ width, height }) => setSize(`${Math.round(width)} x ${Math.round(height)}`))
      const value = styleValue(0, { cache })
      percent.current = value
      attrEffect(gauge, { value, ariaValuenow: value })
      propEffect(output, { textContent: value })
      createEffect<Element>((element, key, next) =>
        element.setAttribute(`data-${key}`, String(next))
      )(marked, { percent: value })
      delay(() => say('delay(): one second after mount'), 1000)
    })
  }, [cache])

  useEffect(() => {
    if (!isTicking) return undefined
    let count = 0
    const tick = frame.update(() => {
      count += 1
      if (ticks.current) ticks.current.textContent = String(count)
    }, true)
    return () => cancelFrame(tick)
  }, [isTicking])

  const toStep = pipe(snap(10), (value) => `${value}px`)
  return (
    <Grid min={280}>
      <Stack gap={2}>
        <Label>hover, press, scope, delay</Label>
        <Row>
          <Pressable ref={hoverRef}>hover()</Pressable>
          <Pressable ref={pressRef}>press()</Pressable>
          <Pressable ref={holdRef}>double press, hold</Pressable>
        </Row>
        <Box>
          {log.map((line, index) => (
            <div key={index}>{line}</div>
          ))}
        </Box>
      </Stack>
      <Stack gap={2}>
        <Label>inView, scrollInfo, resize</Label>
        <Watched ref={watched}>inView: 60% visible</Watched>
        <span>
          page scrolled <Code>{scrolled}</Code>
        </span>
        <Sizer ref={sizeRef}>
          drag the corner: <Code>{size}</Code>
        </Sizer>
      </Stack>
      <Stack gap={2}>
        <Label>attrEffect, propEffect, createEffect</Label>
        <Slider label="value" onValue={(value) => percent.current?.set(value)} />
        <Meter ref={meter} aria-label="meter" min="0" max="100" value="0" />
        <Box ref={custom}>
          textContent from propEffect: <Code ref={text} />
        </Box>
      </Stack>
      <Stack gap={2}>
        <Label>frame loop, pipe and snap</Label>
        <Row>
          <Button aria-pressed={isTicking} onClick={() => setTicking(!isTicking)}>
            frame.update
          </Button>
          <Code ref={ticks}>0</Code>
        </Row>
        <span>
          pipe(snap(10), px)(47) = <Code>{toStep(47)}</Code>, snap([0, 25, 100])(60) ={' '}
          <Code>{snap([0, 25, 100])(60)}</Code>
        </span>
      </Stack>
    </Grid>
  )
}

function HookInView() {
  const ref = useRef<HTMLDivElement>(null)
  const isInView = useInView(ref, { amount: 0.5 })
  return (
    <Box ref={ref}>
      useInView(ref, &#123; amount: 0.5 &#125;): <Code>{String(isInView)}</Code>
    </Box>
  )
}

export function Listeners() {
  return (
    <Section
      id="listeners"
      title="Listeners and effects"
      caption="useInView, hover, press, inView, scrollInfo, resize, attribute effects and the frame loop, each with its cleanup."
    >
      <HookInView />
      <Listening />
    </Section>
  )
}
