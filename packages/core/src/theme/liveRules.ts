import { readSharedState } from '../state'

/** What an element must offer for a live value to be written on it: the CSSOM of its inline declaration. */
export interface LiveElement {
  readonly style: {
    setProperty(name: string, value: string): void
    removeProperty(name: string): string
  }
}

/** What the registry holds for a declared value: what puts an element in and out of its writes, and what makes it keep its rule on `:root` in step. */
export interface LiveHandle {
  attach(element: LiveElement): void
  detach(element: LiveElement): void
  /** Marks the value as read where the engine cannot see the element, and brings its rule on `:root` to the value it holds now. */
  root(): void
}

/** What every copy of the core in a program shares about live values. */
interface LiveState {
  /** The declared values, by the name of their variable. */
  readonly handles: Map<string, LiveHandle>
  /** The names read where the engine cannot see the element, before their value was declared. */
  readonly unseen: Set<string>
  /** How many values were made: until one is, no class is searched for them. */
  made: number
  /** How many of the reads of a value are those of a styled component, which attaches its element (see `beginAttached`). */
  attached: number
}

const state = readSharedState<LiveState>('core.live@1', () => ({
  handles: new Map(),
  unseen: new Set(),
  made: 0,
  attached: 0,
}))

/** Counts a value made. */
export function countLiveValue(): void {
  state.made++
}

/** Whether any value was ever made. */
export function hasLiveValues(): boolean {
  return state.made > 0
}

/** Whether a read of a value now is not one where the engine cannot see the element: a styled component's own, whose element attaches. */
export function isAttachedRead(): boolean {
  return state.attached > 0
}

/** Starts a stretch in which the reference of a value is read by a styled component; pairs with `endAttached`. */
export function beginAttached(): void {
  state.attached++
}

/** Ends the stretch `beginAttached` started. */
export function endAttached(): void {
  state.attached--
}

/** Registers the handle of the value of the variable `name`; returns what takes it out (only if it is still the one registered). */
export function holdLiveHandle(name: string, handle: LiveHandle): () => void {
  state.handles.set(name, handle)
  return () => {
    if (state.handles.get(name) === handle) state.handles.delete(name)
  }
}

/** Whether the variable `name` was read where the engine cannot see the element before it was declared; forgets that, as it is told once. */
export function takeUnseen(name: string): boolean {
  return state.unseen.delete(name)
}

/** The handle of the declared value of the variable `name`, if there is one. */
export function readLiveHandle(name: string): LiveHandle | undefined {
  return state.handles.get(name)
}

/** Records that the variable `name` is read where the engine cannot see the element: at once for a declared value, else when it is declared. */
export function rootLiveName(name: string): void {
  const handle = state.handles.get(name)
  if (handle === undefined) state.unseen.add(name)
  else handle.root()
}
