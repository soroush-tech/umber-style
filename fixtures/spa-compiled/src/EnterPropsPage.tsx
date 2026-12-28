import { animation, on } from '@umber-style/motion'
import { styled } from '@umber-style/react'
import { appear, Below } from './enter'

/** An enter animation in a style that reads props: the run time writes its rule into an adopted sheet. */
export const EnterProps = styled('p', { name: 'EnterProps' })<{ duration: number }>(
  ({ duration }) => on('enter', animation({ keyframes: appear, duration, fill: 'both' }))
)

export default function EnterPropsPage() {
  return (
    <>
      <Below />
      <EnterProps duration={100}>Entering</EnterProps>
    </>
  )
}
