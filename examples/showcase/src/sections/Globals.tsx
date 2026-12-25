import { alpha, Global, globalStyles, keyframes, multiply, styled } from '@umber-style/react'
import { useState } from 'react'
import { Box, Button, Grid, Label, Row, Section, Stack } from '../ui'

const pulse = keyframes(
  { '0%, 100%': { opacity: 1, scale: 1 }, '50%': { opacity: 0.4, scale: 0.8 } },
  { label: 'pulse' }
)
const blocks = keyframes(
  [
    { offset: 0, rotate: '0deg', easing: 'ease-in' },
    { offset: 0.5, rotate: '180deg', easing: 'ease-out' },
    { offset: 0.5, borderRadius: '50%' },
    { offset: 1, rotate: '360deg' },
  ],
  { label: 'blocks' }
)
const template = keyframes`
  from {
    translate: 0 0;
  }
  to {
    translate: 0 -12px;
  }
`
// A function of the theme: tokens, arithmetic and alpha inside steps.
const glow = keyframes(
  (theme) => ({
    from: { backgroundColor: alpha(theme.palette.primary, 0.2), transform: 'translateX(0)' },
    to: {
      backgroundColor: theme.palette.primary,
      transform: `translateX(${multiply(theme.space[5], 2)})`,
    },
  }),
  { label: 'glow' }
)

const Shape = styled('div')(({ theme }) => ({
  width: 40,
  height: 40,
  borderRadius: theme.radii.sm,
  backgroundColor: theme.palette.primary,
}))
const Pulse = styled(Shape)({ animation: `${pulse} 1.4s ease-in-out infinite` })
const Spin = styled(Shape)({
  animationName: blocks,
  animationDuration: 2400,
  animationIterationCount: 'infinite',
})
const Hop = styled(Shape)({ animation: `${template} 500ms ease-in-out infinite alternate` })
const Glow = styled(Shape)({ animation: `${glow} 1.2s ease-in-out infinite alternate` })

// A handle: nothing is written until <Global> mounts it.
const highlight = globalStyles((theme) => ({
  '::selection': { backgroundColor: theme.palette.accent, color: theme.palette.surface },
  '.from-global': { outline: `3px dashed ${theme.palette.accent}`, outlineOffset: 4 },
}))

const demos = [
  ['object', Pulse],
  ['blocks', Spin],
  ['template', Hop],
  ['theme fn', Glow],
] as const

export function Globals() {
  const [isOn, setOn] = useState(false)
  return (
    <Section
      id="globals"
      title="Global styles and keyframes"
      caption="keyframes as an object, an array of blocks, a template and a function of the theme; Global writes rules while it is mounted."
    >
      <Grid min={120}>
        {demos.map(([name, Demo]) => (
          <Stack key={name} gap={3}>
            <Label>{name}</Label>
            <Demo />
          </Stack>
        ))}
      </Grid>
      <Row>
        <Button aria-pressed={isOn} onClick={() => setOn(!isOn)}>
          mount a Global
        </Button>
      </Row>
      <Box className="from-global">
        Select this text while the Global is mounted: the selection colour and this outline come
        from it.
      </Box>
      {isOn && <Global styles={highlight} />}
    </Section>
  )
}
