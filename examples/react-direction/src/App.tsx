import { useEffect, useState } from 'react'
import type { AreaSide } from './Area'
import type { Side } from './cases'
import { EveryStyle } from './EveryStyle'
import { LiveTests } from './LiveTests'
import { Looks } from './Looks'
import { type Measured, measure } from './measure'

const NEXT: Record<AreaSide, AreaSide> = { page: 'rtl', rtl: 'ltr', ltr: 'page' }
const NAMES: Record<AreaSide, string> = {
  page: 'No Direction',
  rtl: 'Direction: right to left',
  ltr: 'Direction: left to right',
}
const FAR = 80
/** Longer than the live values move, in milliseconds. */
const WAIT = 900

export function App() {
  const [page, setPage] = useState<Side>('ltr')
  const [side, setSide] = useState<AreaSide>('page')
  const [move, setMove] = useState({ target: 0, isAnimated: false })
  const [measured, setMeasured] = useState<Measured>()
  const shown = side === 'page' ? page : side
  const go = (isAnimated: boolean) =>
    setMove(({ target }) => ({ target: target === 0 ? FAR : 0, isAnimated }))

  useEffect(() => {
    document.documentElement.dir = page
  }, [page])

  useEffect(() => {
    setMeasured(undefined)
    const timer = setTimeout(() => setMeasured(measure()), WAIT)
    return () => clearTimeout(timer)
  }, [page, side, move])

  return (
    <>
      <header>
        <h1>{NAMES[side]}</h1>
        <p>
          Whole page: {page === 'rtl' ? 'RIGHT TO LEFT' : 'left to right'}. Every blue shape must
          end inside its red ring.
        </p>
        <p role="status" className={measured?.wrong.length === 0 ? 'good' : 'wrong'}>
          {measured
            ? `Measured: ${measured.wrong.length} wrong of ${measured.count}`
            : 'Measuring...'}
        </p>
        <button onClick={() => go(true)}>Move</button>
        <button onClick={() => go(false)}>Jump</button>
        <button onClick={() => setSide(NEXT[side])}>Direction</button>
        <button onClick={() => setPage(page === 'ltr' ? 'rtl' : 'ltr')}>
          {page === 'ltr' ? 'Force page to right to left' : 'Force page to left to right'}
        </button>
      </header>
      <main>
        <LiveTests side={side} isRtl={shown === 'rtl'} {...move} />
        <EveryStyle side={side} shown={shown} />
        <Looks />
      </main>
    </>
  )
}
