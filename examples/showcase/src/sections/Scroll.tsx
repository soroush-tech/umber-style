import {
  animation,
  scroll,
  scrollTimeline,
  timelineScope,
  view,
  viewTimeline,
} from '@umber-style/motion'
import { keyframes, styled } from '@umber-style/react'
import { Box, fade, Grid, Label, rise, Section, Stack, Tile } from '../ui'

const grow = keyframes(
  { from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } },
  { label: 'grow' }
)
const drift = keyframes(
  { from: { transform: 'translateY(60px)' }, to: { transform: 'translateY(-60px)' } },
  { label: 'drift' }
)

// The bar at the top of the page follows the scroll of the document.
export const ProgressBar = styled('div', { name: 'ProgressBar' })(({ theme }) => ({
  position: 'fixed',
  insetBlockStart: 0,
  insetInline: 0,
  height: 4,
  zIndex: 30,
  transformOrigin: '0 0',
  backgroundColor: theme.palette.primary,
  ...animation({ keyframes: grow, timeline: scroll({ source: 'root' }), fill: 'both' }),
}))

const Viewed = styled(Tile)({
  ...animation({
    keyframes: rise,
    timeline: view(),
    range: { start: 'entry 0%', end: 'cover 40%' },
    fill: 'both',
  }),
})

const Scroller = styled(Box)({
  height: 220,
  overflowY: 'auto',
  padding: 0,
  ...scrollTimeline('--box'),
})
const Inner = styled('div')({ padding: 16, display: 'grid', gap: 12 })
const Meter = styled('div')(({ theme }) => ({
  height: 8,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.accent,
  transformOrigin: '0 0',
  ...animation({ keyframes: grow, timeline: '--box', fill: 'both' }),
}))
const Common = styled('div')({ ...timelineScope('--box', '--subject') })

const Stage = styled(Box)({ position: 'relative', overflow: 'clip', minHeight: 260 })
const Subject = styled('div')(({ theme }) => ({
  ...viewTimeline('--subject'),
  height: 220,
  borderRadius: theme.radii.md,
  border: `2px dashed ${theme.palette.border}`,
  display: 'grid',
  placeItems: 'center',
}))
const Parallax = styled('div')<{ speed: number }>(({ theme, speed }) => ({
  position: 'absolute',
  insetInlineStart: speed * 28 + '%',
  top: 96,
  width: 56,
  height: 56,
  borderRadius: theme.radii.full,
  backgroundColor: speed === 1 ? theme.palette.accent : theme.palette.primary,
  opacity: 0.8,
  ...animation({
    keyframes: drift,
    timeline: '--subject',
    range: { start: 'cover 0%', end: 'cover 100%' },
    easing: speed === 1 ? 'linear' : 'ease-in-out',
    fill: 'both',
  }),
  ...(speed === 3 ? { animationDirection: 'reverse' } : null),
}))

const Sideways = styled(Box)({ display: 'flex', gap: 12, overflowX: 'auto' })
const Card = styled(Tile)({
  flex: '0 0 45%',
  height: 90,
  ...animation({
    keyframes: fade,
    timeline: view({ axis: 'inline' }),
    range: { start: 'entry 0%', end: 'contain 0%' },
    fill: 'both',
  }),
})

export function Scroll() {
  return (
    <Section
      id="scroll"
      title="Scroll-driven"
      caption="scroll() drives the bar at the top of the page; view() plays with visibility; named timelines move elements that are not inside their source."
    >
      <Grid>
        <Viewed>view() entry 0% to cover 40%</Viewed>
        <Viewed>no script</Viewed>
        <Viewed>just CSS</Viewed>
      </Grid>
      <Common>
        <Stack gap={3}>
          <Label>scrollTimeline + timelineScope: scroll the box</Label>
          <Meter />
          <Scroller tabIndex={0}>
            <Inner>
              {Array.from({ length: 12 }, (_, index) => (
                <Tile key={index}>row {index + 1}</Tile>
              ))}
            </Inner>
          </Scroller>
          <Label>viewTimeline parallax: scroll the page</Label>
          <Stage>
            <Subject>the subject names --subject</Subject>
            <Parallax speed={0} />
            <Parallax speed={1} />
            <Parallax speed={3} />
          </Stage>
        </Stack>
      </Common>
      <Label>view() on the inline axis: scroll sideways</Label>
      <Sideways tabIndex={0}>
        {Array.from({ length: 8 }, (_, index) => (
          <Card key={index}>{index + 1}</Card>
        ))}
      </Sideways>
    </Section>
  )
}
