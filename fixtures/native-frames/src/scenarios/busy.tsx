// A looping animation while the JavaScript thread is kept busy for 200 of every 250 milliseconds.
import { useEffect } from 'react'
import { AloneTile, EngineTile, Grid } from './tiles'

const BUSY = 200
const EVERY = 250

function Busy({ Tile }: { Tile: typeof AloneTile }) {
  useEffect(() => {
    const timer = setInterval(() => {
      const end = Date.now() + BUSY
      while (Date.now() < end) {
        // Holds the thread on purpose.
      }
    }, EVERY)
    return () => clearInterval(timer)
  }, [])
  return <Grid Tile={Tile} count={60} />
}

export const BusyAlone = () => <Busy Tile={AloneTile} />
export const BusyEngine = () => <Busy Tile={EngineTile} />
