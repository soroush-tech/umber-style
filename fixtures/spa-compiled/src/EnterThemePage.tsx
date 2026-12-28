import { animation, on } from '@umber-style/motion'
import { styled } from '@umber-style/react'
import { appear, Below } from './enter'

/** An enter animation in a base that is a function of the theme: the browser has to run it. */
export const EnterTheme = styled('p', { name: 'EnterTheme' })(({ theme }) => ({
  color: theme.palette.primary,
  ...on('enter', animation({ keyframes: appear, duration: 100, fill: 'both' })),
}))

export default function EnterThemePage() {
  return (
    <>
      <Below />
      <EnterTheme>Entering</EnterTheme>
    </>
  )
}
