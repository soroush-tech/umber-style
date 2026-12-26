import { keyframes, styled } from '@umber-style/react'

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
