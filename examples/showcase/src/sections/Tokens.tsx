import {
  add,
  alpha,
  deg,
  divide,
  em,
  ms,
  multiply,
  negate,
  px,
  rem,
  s,
  styled,
  subtract,
  turn,
  useStyleValue,
  useTheme,
} from '@umber-style/react'
import { Box, Code, Grid, Label, Row, Section, Slider, Stack, Tile } from '../ui'

const Sized = styled(Tile)(({ theme }) => ({
  padding: multiply(theme.space[2], 2),
  marginInlineStart: divide(theme.space[4], 2),
  marginTop: negate(theme.space[1]),
  width: add(theme.space[8], 120),
  minHeight: subtract(theme.space[7], 4),
}))

const Alpha = styled(Box)(({ theme }) => ({
  backgroundColor: alpha(theme.palette.primary, 0.15),
  border: `1px solid ${alpha(theme.palette.primary, 0.6)}`,
}))

const Units = styled('div')({
  padding: px(10),
  fontSize: rem(1.1),
  letterSpacing: em(0.06),
  transform: `rotate(${deg(-2)})`,
  transitionProperty: 'rotate',
  transitionDuration: ms(400),
  border: '2px solid currentColor',
  borderRadius: px(8),
  '&:hover': { rotate: turn(0.02), transitionDelay: s(0.05) },
})

const Stage = styled(Box)({ position: 'relative', height: 72, overflow: 'hidden' })
const Thumb = styled('div')(({ theme }) => ({
  position: 'absolute',
  top: 18,
  width: 36,
  height: 36,
  borderRadius: theme.radii.sm,
  backgroundColor: theme.palette.primary,
}))

let renders = 0

function LiveSlider() {
  const [left, setLeft] = useStyleValue(10, '%')
  renders += 1
  return (
    <Stack gap={2}>
      <Slider label="live value" min={0} max={90} initial={10} onValue={setLeft} />
      <Stage>
        <Thumb style={{ left: `${left}`, rotate: `calc(${left} * 4deg / 1%)` }} />
      </Stage>
      <span>
        The setter renders nothing: renders of this component <Code data-renders>{renders}</Code>
      </span>
    </Stack>
  )
}

export function Tokens() {
  const theme = useTheme()
  const rows = [
    ['multiply(8, 2)', multiply(8, 2)],
    ["multiply('50%', 2)", multiply('50%', 2)],
    ["add('8px', '1em')", add('8px', '1em')],
    ["subtract('var(--x)', 4)", subtract('var(--x)', 4)],
    ['multiply(deg(45), 2)', multiply(deg(45), 2)],
    ['add(em(0.1), em(0.2))', add(em(0.1), em(0.2))],
    ['px(0, 4, 8)', px(0, 4, 8).join(' ')],
    ['turn(0.25) / s(0.2) / ms(200)', `${turn(0.25)} ${s(0.2)} ${ms(200)}`],
  ]
  return (
    <Section
      id="tokens"
      title="Tokens and units"
      caption="Theme values are CSS variables. px, rem, em, ms, s, deg and turn write units; arithmetic on tokens becomes calc()."
    >
      <Grid min={240}>
        <Stack gap={3}>
          <Sized>arithmetic on tokens</Sized>
          <Alpha>alpha(primary, 0.15)</Alpha>
          <Units>unit helpers (hover me)</Units>
          <Code>theme.space[4] is {theme.space[4]} in useTheme()</Code>
        </Stack>
        <Stack gap={2}>
          {rows.map(([call, result]) => (
            <Row key={call}>
              <Code>{call}</Code>
              <span>{String(result)}</span>
            </Row>
          ))}
        </Stack>
      </Grid>
    </Section>
  )
}

export function LiveValues() {
  return (
    <Section
      id="live-values"
      title="Live values: useStyleValue"
      caption="One class, one CSS variable changed in place. Dragging re-renders nothing."
    >
      <Label>drag</Label>
      <LiveSlider />
    </Section>
  )
}
