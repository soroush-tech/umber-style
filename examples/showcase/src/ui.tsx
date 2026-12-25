import { keyframes, styled } from '@umber-style/react'
import type { ReactNode } from 'react'

export const Card = styled('section', { name: 'Section' })(({ theme }) => ({
  backgroundColor: theme.palette.surface,
  border: `1px solid ${theme.palette.border}`,
  borderRadius: theme.radii.lg,
  padding: theme.space[5],
  scrollMarginTop: 72,
  minWidth: 0,
  [`@media (min-width: ${theme.breakpoints.lg})`]: { padding: theme.space[6], scrollMarginTop: 24 },
}))

const Title = styled('h2', { name: 'SectionTitle' })(({ theme }) => ({
  margin: 0,
  fontSize: theme.fontSizes.lg,
  letterSpacing: theme.letterSpacings.tight,
}))

export const Caption = styled('p', { name: 'Caption' })(({ theme }) => ({
  margin: 0,
  marginTop: theme.space[1],
  marginBottom: theme.space[5],
  color: theme.palette.muted,
  fontSize: theme.fontSizes.sm,
}))

interface SectionProps {
  id: string
  title: string
  caption: string
  children: ReactNode
}

export function Section({ id, title, caption, children }: SectionProps) {
  return (
    <Card id={id}>
      <Title>{title}</Title>
      <Caption>{caption}</Caption>
      <Stack>{children}</Stack>
    </Card>
  )
}

interface StackProps {
  /** A step of `theme.space`. */
  gap?: number
}

export const Stack = styled('div', { name: 'Stack' })<StackProps>(({ theme, gap = 4 }) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: theme.space[gap],
  minWidth: 0,
}))

export const Row = styled('div', { name: 'Row' })(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: theme.space[3],
}))

interface GridProps {
  /** The narrowest a column gets, in px. */
  min?: number
}

export const Grid = styled('div', { name: 'Grid' })<GridProps>(({ theme, min = 180 }) => ({
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${min}px), 1fr))`,
  gap: theme.space[3],
}))

export const Label = styled.span(({ theme }) => ({
  fontSize: theme.fontSizes.xs,
  color: theme.palette.muted,
  letterSpacing: theme.letterSpacings.wide,
  textTransform: 'uppercase',
  fontWeight: 600,
}))

export const Code = styled.code(({ theme }) => ({
  fontFamily: theme.fonts.mono,
  fontSize: theme.fontSizes.xs,
  backgroundColor: theme.palette.sunken,
  borderRadius: theme.radii.sm,
  padding: '2px 6px',
  overflowWrap: 'anywhere',
}))

export const Button = styled('button', { name: 'Button' })(({ theme }) => ({
  font: 'inherit',
  fontSize: theme.fontSizes.sm,
  fontWeight: 600,
  cursor: 'pointer',
  paddingBlock: theme.space[2],
  paddingInline: theme.space[4],
  borderRadius: theme.radii.full,
  border: `1px solid ${theme.palette.border}`,
  backgroundColor: theme.palette.surface,
  color: theme.palette.text,
  '&:hover': { borderColor: theme.palette.primary },
  '&:focus-visible': { outline: `2px solid ${theme.palette.accent}`, outlineOffset: 2 },
  '&[aria-pressed="true"]': {
    backgroundColor: theme.palette.primary,
    borderColor: theme.palette.primary,
    color: theme.palette.onPrimary,
  },
  '&:disabled': { opacity: 0.5, cursor: 'default' },
}))

export const Box = styled('div', { name: 'Box' })(({ theme }) => ({
  backgroundColor: theme.palette.sunken,
  borderRadius: theme.radii.md,
  padding: theme.space[4],
  minWidth: 0,
}))

export const Tile = styled('div', { name: 'Tile' })(({ theme }) => ({
  backgroundColor: theme.palette.primary,
  color: theme.palette.onPrimary,
  borderRadius: theme.radii.md,
  padding: theme.space[3],
  fontSize: theme.fontSizes.sm,
  fontWeight: 600,
  textAlign: 'center',
}))

export const Track = styled('div', { name: 'Track' })(({ theme }) => ({
  position: 'relative',
  height: 28,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.sunken,
  overflow: 'hidden',
  containerType: 'inline-size',
}))

export const Dot = styled('span', { name: 'Dot' })(({ theme }) => ({
  position: 'absolute',
  top: 4,
  insetInlineStart: 4,
  width: 20,
  height: 20,
  borderRadius: theme.radii.full,
  backgroundColor: theme.palette.primary,
}))

// A dot that runs along a Track: the distance is the width of the track (a container unit).
export const travel = keyframes(
  { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(calc(100cqw - 28px))' } },
  { label: 'travel' }
)

export const fade = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }, { label: 'fade' })

export const rise = keyframes(
  { from: { opacity: 0, transform: 'translateY(24px)' }, to: { opacity: 1, transform: 'none' } },
  { label: 'rise' }
)

const Input = styled('input', { name: 'Slider' })(({ theme }) => ({
  accentColor: theme.palette.primary,
  flex: 1,
  minWidth: 160,
}))

interface SliderProps {
  label: string
  onValue: (value: number) => void
  min?: number
  max?: number
  step?: number
  initial?: number
}

export function Slider({ label, onValue, min = 0, max = 100, step = 1, initial = 0 }: SliderProps) {
  return (
    <Row>
      <Label>{label}</Label>
      <Input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        defaultValue={initial}
        onChange={(event) => onValue(Number(event.target.value))}
      />
    </Row>
  )
}
