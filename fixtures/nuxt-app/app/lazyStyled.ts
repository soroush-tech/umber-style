import { styled } from '@umber-style/vue'

/** Used by the lazy component alone: its CSS file is in the chunk of that component. */
export const Accent = styled('aside', { name: 'Accent' })(({ theme }) => ({
  borderTop: `3px solid ${theme.palette.accent}`,
  color: theme.palette.accent,
  paddingTop: theme.space[2],
}))

/** Used by the component that hydrates when it is scrolled to. */
export const Late = styled('div', { name: 'Late' })(({ theme }) => ({
  color: theme.palette.muted,
  outline: `2px solid ${theme.palette.primary}`,
  padding: theme.space[3],
}))

/** Used by the server island alone, with tokens that no other component reads. */
export const Island = styled('div', { name: 'Island' })(({ theme }) => ({
  borderLeft: `6px solid ${theme.palette.accent}`,
  paddingLeft: theme.space[4],
}))

/** Used by the server-rendered part of a Teleport alone, so that its rule is read from the teleports. */
export const Aside = styled('div', { name: 'Aside' })(({ theme }) => ({
  color: theme.palette.accent,
  border: `1px dashed ${theme.palette.border}`,
}))
