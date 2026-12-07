import { Heading, Page } from '@umber-fixtures/shared/components'
import { keyframes, style, styled } from '@umber-fixtures/shared/style'
import {
  attrEffect,
  mapValue,
  pointerValue,
  scrollTo,
  scrub,
  styleValue,
} from '@umber-style/motion'
import { useMotionValue, useSpringValue } from '@umber-style/motion/react'
import { useEffect, useRef } from 'react'

// The live motion of @umber-style/motion on a prerendered page: a pointer that scrubs an animation, a
// spring that is retargeted in flight, a scroll with motion's easing, an attribute that follows a value
// and a colour mixed from a value. Every value is a CSS variable: no element is given a `style` attribute.

const { cache } = style

const slide = keyframes(
  { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(300px)' } },
  { label: 'live-slide' }
)

// Made at the top of the module, so a server and a browser name each variable alike.
const pointer = pointerValue({ cache })
const level = styleValue(0, { cache })
const tint = mapValue(level, [0, 100], ['rgb(255, 0, 0)', 'rgb(0, 0, 255)'], { cache })

const scrubbed = scrub(pointer, { keyframes: slide, duration: 1000, easing: 'linear' })

const Scrubbed = styled('div', { name: 'LiveScrubbed' })({
  ...scrubbed,
  width: 40,
  height: 40,
  backgroundColor: 'currentColor',
})

const Ball = styled('div', { name: 'LiveBall' })({ width: 40, height: 40, borderRadius: 20 })

const Meter = styled('div', { name: 'LiveMeter' })({ width: 200, height: 20 })

const Swatch = styled('div', { name: 'LiveSwatch' })({ width: 60, height: 60 })

const Gap = styled('div', { name: 'LiveGap' })({ height: 2400 })

/** A spring that follows a target which two buttons move: 200, and then 400 while it is still on its way. */
function Spring() {
  const target = useMotionValue(0, { cache })
  const x = useSpringValue(target, { stiffness: 170, damping: 30, mass: 1, unit: 'px', cache })
  return (
    <section>
      <Ball data-testid="live-ball" style={{ transform: `translateX(${x})` }} />
      <button data-testid="live-spring-start" onClick={() => target.set(200)}>
        Spring to 200
      </button>
      <button data-testid="live-spring-retarget" onClick={() => target.set(400)}>
        Retarget to 400
      </button>
    </section>
  )
}

/** A meter whose `aria-valuenow` follows `level` and a swatch whose colour is mixed from it. */
function Level() {
  const meter = useRef<HTMLDivElement>(null)
  useEffect(() => attrEffect(meter.current!, { ariaValuenow: level }), [])
  return (
    <section>
      <Meter ref={meter} role="progressbar" aria-valuenow={0} data-testid="live-meter" />
      <Swatch data-testid="live-swatch" style={{ backgroundColor: tint }} />
      <button data-testid="live-level" onClick={() => level.set(100)}>
        Level 100
      </button>
    </section>
  )
}

export default function MotionLivePage() {
  const target = useRef<HTMLParagraphElement>(null)
  return (
    <Page data-testid="page-motion-live">
      <Heading>Live motion</Heading>
      <Scrubbed data-testid="live-scrubbed" />
      <Spring />
      <Level />
      <button
        data-testid="live-scroll"
        onClick={() => scrollTo(target.current!, { duration: 400, easing: 'ease-in-out' })}
      >
        Scroll down
      </button>
      <Gap />
      <p ref={target} data-testid="live-target">
        Target
      </p>
      <Gap />
    </Page>
  )
}
