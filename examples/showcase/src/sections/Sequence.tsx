import {
  animate,
  type AnimateControls,
  easeOut,
  scrollTo,
  smoothScroll,
  styleValue,
  type StyleValue,
} from '@umber-style/motion'
import { styled, useCache } from '@umber-style/react'
import { useEffect, useRef, useState } from 'react'
import { Box, Button, Code, Label, Row, Section, Slider, Stack, Tile } from '../ui'

const Well = styled(Box)({ padding: 6, borderRadius: 999 })
const Bar = styled('div')(({ theme }) => ({
  height: 14,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.accent,
  transformOrigin: '0 50%',
}))
const Area = styled(Box)({ height: 120, overflowY: 'auto' })

export function Sequence() {
  const cache = useCache()
  const title = useRef<HTMLDivElement>(null)
  const subtitle = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const run = useRef<AnimateControls>(null)
  const [values, setValues] = useState<{ x: StyleValue } | null>(null)
  const [status, setStatus] = useState('not started')
  const [isSmooth, setSmooth] = useState(false)

  useEffect(() => {
    const x = styleValue(0, { cache })
    setValues({ x })
    return () => {
      run.current?.stop()
      x.destroy()
    }
  }, [cache])

  useEffect(() => (isSmooth ? smoothScroll({ smoothing: 100 }) : undefined), [isSmooth])

  const play = () => {
    const heading = title.current
    const subheading = subtitle.current
    const tile = card.current
    if (!values || !heading || !subheading || !tile) return
    run.current?.stop()
    values.x.jump(0)
    const show = [
      { opacity: 0, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'none' },
    ]
    const controls = animate([
      [heading, show, { duration: 500, easing: easeOut, fill: 'backwards' }],
      [values.x, 1, { duration: 900, at: '-100', easing: 'ease-in-out' }],
      'settled',
      [subheading, show, { duration: 400, at: 'settled', fill: 'backwards' }],
      [tile, [{ scale: 0.8 }, { scale: 1.05 }, { scale: 1 }], { duration: 500, at: '<' }],
    ])
    run.current = controls
    setStatus('playing')
    controls.finished.then(() => run.current === controls && setStatus('finished'))
  }

  return (
    <Section
      id="sequence"
      title="Sequences and scrolling"
      caption="animate([...]) runs segments on several targets with one set of controls; scrollTo and smoothScroll move the page."
    >
      <Stack gap={3}>
        <Row>
          <Button data-testid="sequence" onClick={play}>
            play sequence
          </Button>
          <Button onClick={() => run.current?.pause()}>pause</Button>
          <Button onClick={() => run.current?.play()}>resume</Button>
          <Button onClick={() => run.current?.complete()}>complete</Button>
          <Button onClick={() => run.current && (run.current.speed = -1)}>reverse</Button>
          <Code data-testid="status">{status}</Code>
        </Row>
        <Slider
          label="seek (ms)"
          max={1700}
          step={10}
          onValue={(time) => run.current && (run.current.pause(), (run.current.time = time))}
        />
        <Box ref={title}>Title: first segment</Box>
        <Well>
          <Bar style={values && { transform: `scaleX(${values.x})` }} />
        </Well>
        <Box ref={subtitle}>Subtitle: at the label 'settled'</Box>
        <Tile ref={card}>starts with the segment before ('&lt;')</Tile>
        <Label>scrollTo and smoothScroll</Label>
        <Row>
          <Button
            onClick={() =>
              scrollTo('#basics', { duration: 900, easing: 'ease-in-out', offset: -80 })
            }
          >
            scrollTo the top section
          </Button>
          <Button
            onClick={() =>
              area.current &&
              scrollTo(area.current.scrollHeight, { duration: 700, container: area.current })
            }
          >
            scroll the box to its end
          </Button>
          <Button aria-pressed={isSmooth} onClick={() => setSmooth(!isSmooth)}>
            smoothScroll the page (wheel)
          </Button>
        </Row>
        <Area ref={area} tabIndex={0}>
          {Array.from({ length: 12 }, (_, index) => (
            <p key={index}>line {index + 1}</p>
          ))}
        </Area>
      </Stack>
    </Section>
  )
}
