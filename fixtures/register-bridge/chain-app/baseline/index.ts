// The program that check-type-cost.mjs subtracts from the app's: it imports the design-system layer, and
// so the same declarations and engine source, and uses nothing of it. The difference is the cost of the
// app's use of the chain, without the engine's own source.
import * as design from '@umber-fixtures/register-bridge-design'

export const layer: unknown = design
