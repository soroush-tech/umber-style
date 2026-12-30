import { keyframes, styled } from '@umber-fixtures/shared/style'
import { animation, on } from 'react-umber/motion'

// The same `on('enter')` as in `parts.tsx`, imported through a package that re-exports motion: a bundler
// may skip such a package and the entry of motion behind it, and what starts the observer with them. Nothing
// here may import motion itself, or a file that does.
const appear = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } })

const Below = styled('div')({ height: '200vh' })

const Entering = styled('p')(
  on('enter', animation({ keyframes: appear, duration: 100, fill: 'both' }))
)

export default function Page() {
  return (
    <main>
      <Below />
      <Entering>Entering through an umbrella</Entering>
    </main>
  )
}
