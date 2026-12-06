import { Heading, Page } from '@umber-fixtures/shared/components'
import { keyframes, styled } from '@umber-fixtures/shared/style'
import { animation, on, stagger, viewTimeline } from '@umber-style/motion'

const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'motion-fade' })
const drift = keyframes(
  {
    from: { opacity: 0.2, transform: 'translateY(80px)' },
    to: { opacity: 1, transform: 'translateY(0)' },
  },
  { label: 'motion-drift' }
)

const ITEMS = 5
const delayOf = stagger({ step: 80 })

const Hover = styled('button', { name: 'MotionHover' })({
  font: 'inherit',
  opacity: 1,
  ...on('hover', { opacity: 0.5 }, { duration: 100 }),
})

const Item = styled('li', { name: 'MotionItem' })<{ index: number }>(({ index }) => ({
  ...animation({ keyframes: fade, duration: 400, fill: 'both' }),
  animationDelay: delayOf(index, ITEMS),
}))

const Gap = styled('div', { name: 'MotionGap' })({ height: 1600 })

const Section = styled('section', { name: 'MotionSection' })({
  height: 900,
  ...viewTimeline('--section'),
})

const Parallax = styled('h2', { name: 'MotionParallax' })({
  ...animation({
    keyframes: drift,
    timeline: '--section',
    range: { start: 'entry-crossing 0%', end: 'exit-crossing 100%' },
    fill: 'both',
  }),
})

const Enter = styled('p', { name: 'MotionEnter' })({
  ...on('enter', animation({ keyframes: fade, duration: 200, fill: 'both' }), { repeat: false }),
})

// The motion of @umber-style/motion on a prerendered page: a hover, a staggered list, an element that
// enters below the fold and a heading driven by the scroll of its section.
export default function MotionPage() {
  return (
    <Page data-testid="page-motion">
      <Heading>Motion</Heading>
      <Hover data-testid="motion-hover">Hover</Hover>
      <ul data-testid="motion-list">
        {Array.from({ length: ITEMS }, (_, index) => (
          <Item key={index} index={index} data-testid="motion-item">
            Item {index}
          </Item>
        ))}
      </ul>
      <Gap />
      <Section data-testid="motion-section">
        <Parallax data-testid="motion-parallax">Parallax</Parallax>
      </Section>
      <Gap />
      <Enter data-testid="motion-enter">Entered</Enter>
      <Gap />
    </Page>
  )
}
