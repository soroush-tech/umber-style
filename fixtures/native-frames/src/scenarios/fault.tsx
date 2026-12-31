// The fault put in on purpose: the engine's arm is mounted again every second, the other arm is not. A
// report that does not show it cannot be trusted to show a real one.
import { AloneTile, EngineTile, Grid } from './tiles'
import { useTick } from './useTick'

const COUNT = 150

export const FaultAlone = () => <Grid Tile={AloneTile} count={COUNT} />

export function FaultEngine() {
  const generation = useTick(1000)
  return <Grid key={generation} Tile={EngineTile} count={COUNT} />
}
