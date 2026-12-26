import { ThemeProvider } from '@umber-style/react'
import { lazy, StrictMode, Suspense, use, useEffect, useState } from 'react'
import {
  Button,
  Chip,
  LargeTitle,
  Late,
  Panel,
  Pulse,
  Title,
  VariantButton,
  WidthBox,
} from './components'
import { mark } from './marks'

const LazyCard = lazy(() => import('./LazyCard'))
const Extra = lazy(() => import('./Extra'))

/** A part that the server sends when `delay` is over. The browser has nothing to wait for. */
function LatePart({ delay, isChanged }: { delay?: Promise<void>; isChanged: boolean }) {
  if (delay) use(delay)
  return (
    <div>
      <Late>Late</Late>
      <Late gap={isChanged ? 21 : 17}>Late with a gap</Late>
    </div>
  )
}

export function App({ delay }: { delay?: Promise<void> }) {
  const [isChanged, setChanged] = useState(false)
  const [isOpen, setOpen] = useState(false)
  const [isUmber, setIsUmber] = useState(false)
  const [width, setWidth] = useState('200')
  useEffect(() => mark('app'), [])
  const tone = isChanged ? '#fbdcdc' : '#d7f5dd'
  const extra = <Suspense fallback={null}>{isOpen ? <Extra /> : null}</Suspense>
  return (
    <StrictMode>
      <ThemeProvider theme={{}}>
        <main>
          <button onClick={() => setChanged(true)}>Change</button>
          <button onClick={() => setOpen(true)}>Open</button>
          <Title>Page</Title>
          <Button data-hover>Base</Button>
          <Button data-hover tone={tone}>
            Props
          </Button>
          <Button data-hover style={{ padding: 20, '&:hover': { opacity: 0.5 } }}>
            Style
          </Button>
          <Chip data-hover tone={tone}>
            Chip
          </Chip>
          <VariantButton variant={isUmber} onClick={() => setIsUmber(!isUmber)}>
            Variant
          </VariantButton>
          <label>
            Width{' '}
            <input
              type="number"
              min={0}
              value={width}
              onChange={(event) => setWidth(event.target.value)}
            />
          </label>
          <WidthBox width={Number(width)}>Box</WidthBox>
          <LargeTitle size={isChanged ? 40 : 36}>Large</LargeTitle>
          <Pulse>Pulse</Pulse>
          <Panel>Root theme</Panel>
          {extra}
          <ThemeProvider theme={{ palette: { primary: '#b3261e', accent: '#0b7a3b' } }}>
            <Panel gap={isChanged ? 13 : 6}>Another token</Panel>
            <Button data-hover>Another token</Button>
            {extra}
            <ThemeProvider theme={{ breakpoints: { md: '500px' } }}>
              <Panel>Another breakpoint</Panel>
            </ThemeProvider>
          </ThemeProvider>
          <Suspense fallback={<p>Loading</p>}>
            <LatePart delay={delay} isChanged={isChanged} />
          </Suspense>
          <Suspense fallback={<p>Loading</p>}>
            <LazyCard isChanged={isChanged} />
          </Suspense>
        </main>
      </ThemeProvider>
    </StrictMode>
  )
}
