import { keyframes, styled } from '@umber-style/react'
import { reads } from './reads'

/** A static base, with `:hover`, and a function of props over it. */
export const Button = styled('button', { name: 'Button' })<{ tone?: string }>(
  ({ theme }) => ({
    color: theme.palette.text,
    backgroundColor: theme.palette.surface,
    padding: theme.space[2],
    border: '1px solid currentColor',
    '&:hover': { color: theme.palette.primary, borderStyle: 'dashed' },
  }),
  ({ tone }) => ({ backgroundColor: tone })
)

/** Another component over a compiled one. */
export const WideButton = styled(Button, { name: 'WideButton' })({ width: 240, borderRadius: 6 })

/** Fully static. */
export const Title = styled('h1', { name: 'Title' })({ fontSize: 28, margin: '0 0 12px' })

/** A media query of the theme: a breakpoint is written as its value, not as a variable. */
export const Panel = styled('section', { name: 'Panel' })(({ theme }) => ({
  color: theme.palette.primary,
  padding: theme.space[1],
  [`@media (min-width: ${theme.breakpoints.md})`]: { padding: theme.space[3] },
}))

const pulse = keyframes({ from: { opacity: 0.2 }, to: { opacity: 1 } }, { label: 'pulse' })

/** An animation. */
export const Pulse = styled('div', { name: 'Pulse' })({
  animation: `${pulse} 1s linear infinite alternate`,
})

/** The style of `Tag` in `LazyPage.tsx` too, so the same class is in the files of both chunks. */
export const Tag = styled('span', { name: 'Tag' })<{ gap?: number }>(
  { display: 'inline-block', padding: 6, backgroundColor: '#ffe9b0' },
  ({ gap }) => ({ padding: gap })
)

/** A `:hover` rule in the base, and a function of props that sets the same property. */
export const Chip = styled('span', { name: 'Chip' })<{ tone?: string }>(
  {
    display: 'inline-block',
    backgroundColor: '#dddddd',
    '&:hover': { backgroundColor: '#8ab4f8' },
  },
  ({ tone }) => ({ backgroundColor: tone })
)

/** A function of the props alone over a static component: its element has the class of each. */
export const LargeTitle = styled(Title, { name: 'LargeTitle' })<{ size?: number }>(({ size }) => ({
  fontSize: size,
}))

/** A static base, and a color that a prop picks: the base is in the CSS file, each color is a class of the run time. */
export const VariantButton = styled('button', { name: 'VariantButton' })<{ variant?: boolean }>(
  { color: '#ffffff', padding: '8px 16px', border: 0, borderRadius: 6, cursor: 'pointer' },
  ({ variant }) => ({ background: variant ? '#635147' : '#000000' })
)

/** A static base, and a value that comes from a prop as it is: each width is a class of the run time. */
export const WidthBox = styled('div', { name: 'WidthBox' })<{ width: number }>(
  { color: '#ffffff', background: '#635147', padding: 8, borderRadius: 6 },
  ({ width }) => ({ width })
)

/** A base of an object and a function of the theme that count each time they are read. */
export const Counted = styled('p', { name: 'Counted' })<{ gap?: number }>(
  {
    get letterSpacing() {
      reads.count++
      return 1
    },
  },
  ({ theme }) => {
    reads.count++
    return { color: theme.palette.primary }
  },
  ({ gap }) => ({ padding: gap })
)
