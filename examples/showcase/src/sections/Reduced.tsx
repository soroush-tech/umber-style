import { animation, on, type ReduceMotion } from '@umber-style/motion'
import { styled, useMediaQuery } from '@umber-style/react'
import { Code, Grid, Section, Stack, Tile, Track, Dot, travel } from '../ui'

const reductions = ['end', 'none'] as const

const Run = styled(Dot)<{ reduce: ReduceMotion }>(({ reduce }) =>
  animation({
    keyframes: travel,
    duration: 1500,
    iterations: 'infinite',
    direction: 'alternate',
    reduce,
  })
)
const Lift = styled(Tile)<{ reduce: ReduceMotion }>(({ reduce }) =>
  on('hover', { transform: 'translateY(-8px)' }, { duration: 500, reduce })
)

export function Reduced() {
  const isReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  return (
    <Section
      id="reduced"
      title="Reduced motion"
      caption="reduce: 'end' (the default) lands on the end state for visitors who ask for less motion; 'none' leaves it to you."
    >
      <span>
        prefers-reduced-motion: reduce is <Code>{String(isReduced)}</Code>. Change it in the system
        settings or in DevTools (Rendering).
      </span>
      <Grid min={240}>
        {reductions.map((reduce) => (
          <Stack key={reduce} gap={2}>
            <Code>reduce: '{reduce}'</Code>
            <Track>
              <Run reduce={reduce} />
            </Track>
            <Lift reduce={reduce}>hover</Lift>
          </Stack>
        ))}
      </Grid>
    </Section>
  )
}
