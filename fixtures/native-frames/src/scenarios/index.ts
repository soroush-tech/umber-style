import type { ComponentType } from 'react'
import type { Arm } from '../report/plan'
import { FAULT_SCENARIO } from '../report/report'
import { BusyAlone, BusyEngine } from './busy'
import { FaultAlone, FaultEngine } from './fault'
import { LayoutAlone, LayoutEngine } from './layout'
import { ListAlone, ListEngine } from './list'
import { LoopAlone, LoopEngine } from './loop'
import { TransitionAlone, TransitionEngine } from './transition'

export const scenarios: Record<string, Record<Arm, ComponentType>> = {
  loop: { alone: LoopAlone, engine: LoopEngine },
  transition: { alone: TransitionAlone, engine: TransitionEngine },
  list: { alone: ListAlone, engine: ListEngine },
  layout: { alone: LayoutAlone, engine: LayoutEngine },
  busy: { alone: BusyAlone, engine: BusyEngine },
  [FAULT_SCENARIO]: { alone: FaultAlone, engine: FaultEngine },
}
