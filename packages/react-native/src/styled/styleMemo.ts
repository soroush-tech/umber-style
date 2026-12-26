import { callCheckedStyle, createInputMemo, type InputMemo } from '@umber-style/core/internal'
import { warnAboutStaleMemo } from '../window'
import type { Motion } from '../types'
import { isMovingStyle, type StyleFunction, type StyleResult } from './styledParts'
import { collectKeys, type StyleKeys } from './toNativeStyle'

/** What the function styles of a component gave for one render: their results by the index of their style, the keys they name, and whether one animates. */
export interface FunctionRun {
  results: StyleResult[]
  found: StyleKeys | undefined
  isMoving: boolean
}

/** What `createFunctionStyles` is made from. */
export interface FunctionStylesOptions {
  name: string | undefined
  /** The styles of the component, in order. */
  styles: readonly unknown[]
  /** In development, what a write into the frozen argument is thrown again with; else undefined. */
  owner: string | undefined
  motion: Motion | undefined
  /** Whether the object styles of the component animate: where `isMoving` of a run starts. */
  isAnimated: boolean
  /** Whether the input memo is on for the component. */
  isEnabled: boolean
}

/** Whether two runs are the same by their text; a run that has no text (a cycle, a big number) counts as the same, since it cannot be told. */
function isSameRun(first: FunctionRun, second: FunctionRun): boolean {
  try {
    return JSON.stringify(first) === JSON.stringify(second)
  } catch {
    return true
  }
}

/**
 * The input memo of a component's function styles, or undefined when it is off for the component. With
 * `isChecked` (development) it never answers: it runs the functions and warns, once, when what they gave
 * is not what it kept (`packages/core/src/style/inputMemo.md`).
 */
export function createStyleMemo(
  name: string | undefined,
  isChecked: boolean,
  isEnabled: boolean
): InputMemo<FunctionRun> | undefined {
  if (!isEnabled) return undefined
  return createInputMemo<FunctionRun>({
    isSame: isSameRun,
    onStale: isChecked ? (readNames) => warnAboutStaleMemo(name, readNames) : undefined,
  })
}

/**
 * What a styled component does with its function styles, made when the component is made: `run(argument)`
 * calls each of them (checked in development) and gives the run, and `memo` is their input memo.
 */
export function createFunctionStyles({
  name,
  styles,
  owner,
  motion,
  isAnimated,
  isEnabled,
}: FunctionStylesOptions) {
  /**
   * Calls each function style with `argument`: the results by the index of their style, the keys they
   * name (their queries are known once they ran, and come after the others), and whether one of them animates.
   */
  const run = (argument: Record<string, unknown>): FunctionRun => {
    const results: StyleResult[] = []
    let found: StyleKeys | undefined
    let isMoving = isAnimated
    for (let index = 0; index < styles.length; index++) {
      const style = styles[index]
      if (typeof style !== 'function') continue
      const result =
        owner === undefined
          ? (style as StyleFunction)(argument)
          : callCheckedStyle(style as StyleFunction, argument, owner)
      results[index] = result
      if (result) found = collectKeys(result, found)
      isMoving ||= isMovingStyle(result, motion)
    }
    return { results, found, isMoving }
  }
  return { run, memo: createStyleMemo(name, owner !== undefined, isEnabled) }
}
