import { animation, on } from '@umber-style/motion'
import { styled } from '@umber-style/react'
import { appear, Below } from './enter'

/** An enter animation in a static base: the build writes its rule into a CSS file. */
export const EnterObject = styled('p', { name: 'EnterObject' })(
  on('enter', animation({ keyframes: appear, duration: 100, fill: 'both' }))
)

export default function EnterObjectPage() {
  return (
    <>
      <Below />
      <EnterObject>Entering</EnterObject>
    </>
  )
}
