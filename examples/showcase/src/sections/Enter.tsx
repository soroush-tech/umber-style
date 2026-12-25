import { animation, easeInOut, easeOut, on, stagger, type StaggerDelay } from '@umber-style/motion'
import { styled } from '@umber-style/react'
import { useState } from 'react'
import { Button, Code, Grid, Label, rise, Row, Section, Stack, Tile } from '../ui'

const Reveal = styled(Tile)<{ repeat: boolean }>(({ repeat }) =>
  on('enter', animation({ keyframes: rise, duration: 700, easing: easeOut, fill: 'both' }), {
    repeat,
  })
)

const delayNames = ['first', 'last', 'center', 'index 2', 'eased'] as const
type DelayName = (typeof delayNames)[number]

const delays: Record<DelayName, StaggerDelay> = {
  first: stagger({ step: 90 }),
  last: stagger({ step: 90, from: 'last' }),
  center: stagger({ step: 90, from: 'center' }),
  'index 2': stagger({ step: 90, from: 2 }),
  eased: stagger({ step: 90, ease: easeInOut, startDelay: 100 }),
}

interface ItemProps {
  order: DelayName
  index: number
  count: number
}

const Item = styled('li', { name: 'StaggerItem' })<ItemProps>(({ theme, order, index, count }) => ({
  listStyle: 'none',
  flex: 1,
  height: 56,
  borderRadius: theme.radii.sm,
  backgroundColor: theme.palette.primary,
  ...animation({ keyframes: rise, duration: 450, easing: easeOut, fill: 'both' }),
  animationDelay: delays[order](index, count),
}))
const List = styled('ul')({ display: 'flex', gap: 8, margin: 0, padding: 0 })

const ripple = stagger({ step: 90, grid: [6, 4], from: 'center' })
const Cell = styled('span')<{ index: number }>(({ theme, index }) => ({
  aspectRatio: '1',
  borderRadius: theme.radii.sm,
  backgroundColor: theme.palette.accent,
  ...animation({ keyframes: rise, duration: 400, fill: 'both' }),
  animationDelay: ripple(index, 24),
}))
const Cells = styled('div')({
  display: 'grid',
  gridTemplateColumns: 'repeat(6, 1fr)',
  gap: 6,
  maxWidth: 300,
})

export function Enter() {
  const [order, setOrder] = useState<DelayName>('first')
  const [run, setRun] = useState(0)
  return (
    <Section
      id="enter"
      title="on('enter') and stagger()"
      caption="Animations that start when an element scrolls into view (once, or each time), and a delay for each child of a list."
    >
      <Grid>
        <Reveal repeat={false}>repeat: false</Reveal>
        <Reveal repeat>repeat: true (scroll away and back)</Reveal>
        <Reveal repeat={false}>enter</Reveal>
      </Grid>
      <Row>
        {delayNames.map((key) => (
          <Button
            key={key}
            aria-pressed={order === key}
            onClick={() => {
              setOrder(key)
              setRun(run + 1)
            }}
          >
            from {key}
          </Button>
        ))}
      </Row>
      <List key={run}>
        {Array.from({ length: 7 }, (_, index) => (
          <Item key={index} order={order} index={index} count={7} />
        ))}
      </List>
      <Stack gap={2}>
        <Label>grid stagger from the centre</Label>
        <Code>stagger(&#123; step: 90, grid: [6, 4], from: 'center' &#125;)</Code>
        <Cells key={`g${run}`}>
          {Array.from({ length: 24 }, (_, index) => (
            <Cell key={index} index={index} />
          ))}
        </Cells>
        <Row>
          <Button onClick={() => setRun(run + 1)}>replay</Button>
        </Row>
      </Stack>
    </Section>
  )
}
