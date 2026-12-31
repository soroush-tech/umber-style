// A looping animation while the screen renders again, ten times a second.
import { AloneTile, EngineTile, Grid } from './tiles'
import { useTick } from './useTick'

function Loop({ Tile }: { Tile: typeof AloneTile }) {
  const tick = useTick(100)
  return <Grid Tile={Tile} count={60} tick={tick} />
}

export const LoopAlone = () => <Loop Tile={AloneTile} />
export const LoopEngine = () => <Loop Tile={EngineTile} />
